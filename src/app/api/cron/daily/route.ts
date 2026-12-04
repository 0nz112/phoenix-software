import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Daily maintenance: expire subscriptions, renewal reminders (7/3/1/0 days), overdue alerts.
 * Call with:  POST /api/cron/daily   Authorization: Bearer <CRON_SECRET>
 * (Railway Cron service — see README). Idempotent: safe to call more than once a day.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const given = Buffer.from(auth.replace(/^Bearer\s+/i, ""));
  if (!secret || secret.length < 16 && process.env.NODE_ENV === "production") {
    return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await db.asSystem(async (q) => (await q.one<{ r: unknown }>("select app.daily_maintenance() as r"))!.r);
  return Response.json(result);
}
