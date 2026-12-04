import { createPool, makeDb } from "./db/core";

const HOUR = 60 * 60 * 1000;
let started = false;

export function startScheduler() {
  if (started) return;
  started = true;
  const pool = createPool(process.env.DATABASE_URL!);
  const db = makeDb(pool);
  const run = async () => {
    try {
      const r = await db.asSystem(async (q) => (await q.one<{ r: unknown }>("select app.daily_maintenance() as r"))!.r);
      console.log("[scheduler] daily maintenance", JSON.stringify(r));
    } catch (e) {
      console.error("[scheduler] daily maintenance failed:", (e as Error).message);
    }
  };
  setTimeout(run, 30_000).unref();
  setInterval(run, HOUR).unref();
}
