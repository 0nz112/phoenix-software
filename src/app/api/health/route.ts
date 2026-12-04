import { db } from "@/lib/db";

// Railway health check: the app is healthy only if the database answers.
export async function GET() {
  try {
    await db.asPublic((q) => q.one("select 1"));
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
