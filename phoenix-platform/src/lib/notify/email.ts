import "server-only";

export type SendResult = { sent: true; id?: string } | { sent: false; reason: "not_configured" | "provider_error"; detail?: string };

/**
 * Email delivery. Uses the Resend HTTP API when RESEND_API_KEY and EMAIL_FROM are set.
 * Without them nothing is sent and the caller is told so — we never pretend a message went out.
 */
export async function sendEmail(to: string, subject: string, html: string): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email:not-configured] to=${to} subject="${subject}"\n${html.replace(/<[^>]+>/g, " ")}`);
    }
    return { sent: false, reason: "not_configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html }),
    });
    if (!res.ok) return { sent: false, reason: "provider_error", detail: `HTTP ${res.status}` };
    const body = (await res.json()) as { id?: string };
    return { sent: true, id: body.id };
  } catch (e) {
    return { sent: false, reason: "provider_error", detail: (e as Error).message };
  }
}

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}
