/**
 * Runs once when the server starts. Schedules the daily maintenance job in-process
 * (expiry, renewal reminders, overdue alerts) every hour — it is idempotent, so no
 * external cron service is required on Railway. Set DISABLE_INTERNAL_CRON=1 to turn it off.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DISABLE_INTERNAL_CRON === "1") return;
  if (process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_URL) return;
  const { startScheduler } = await import("./lib/scheduler");
  startScheduler();
}
