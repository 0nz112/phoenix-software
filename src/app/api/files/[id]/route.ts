import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/dal";
import { readStored } from "@/lib/storage";

/** Serves an uploaded file only if the current user may see its `files` row (RLS decides). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  const row = user
    ? await db.asUser(user.id, (q) => q.one<{ path: string; mime_type: string; original_name: string | null }>("select path, mime_type, original_name from files where id = $1", [id]))
    : await db.asPublic((q) => q.one<{ path: string; mime_type: string; original_name: string | null }>("select path, mime_type, original_name from files where id = $1 and visibility = 'public'", [id]));
  if (!row) return new Response("Not found", { status: 404 });
  try {
    const buf = await readStored(row.path);
    const name = encodeURIComponent(row.original_name ?? "file");
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": row.mime_type,
        "Content-Disposition": `${row.mime_type.startsWith("image/") || row.mime_type === "application/pdf" ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("File missing from storage", { status: 410 });
  }
}
