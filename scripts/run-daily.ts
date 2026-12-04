/** Runs daily maintenance directly against the DB (used by the Railway Cron service). */
import { createPool, makeDb } from "../src/lib/db/core";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = createPool(url);
  const result = await makeDb(pool).asSystem(async (q) => (await q.one<{ r: unknown }>("select app.daily_maintenance() as r"))!.r);
  console.log("daily maintenance:", JSON.stringify(result));
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
