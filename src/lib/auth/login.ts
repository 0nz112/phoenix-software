import type { DbAccess } from "@/lib/db/core";
import { dummyHash, verifyPassword } from "./password";
import type { Role } from "./roles";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
export const MAX_FAILURES_PER_IP = 20;

export type LoginResult =
  | { ok: true; user: { id: string; role: Role; must_change_password: boolean } }
  | { ok: false; reason: "invalid" | "locked" | "inactive" | "rate_limited" };

type Meta = { ip: string | null; userAgent: string | null };

/**
 * Verifies credentials with brute-force protection:
 *  - account lock after 5 consecutive failures (15 min)
 *  - IP throttle after 20 failures in 15 min
 *  - constant-time behaviour for unknown accounts
 * Runs with system privileges because the password hash is never exposed to the app role.
 */
export async function authenticate(db: DbAccess, identifierRaw: string, password: string, meta: Meta): Promise<LoginResult> {
  const identifier = identifierRaw.trim().toLowerCase();
  return db.asSystem(async (q) => {
    const log = (userId: string | null, success: boolean, reason: string) =>
      q.query("insert into login_events (user_id, identifier, success, reason, ip, user_agent) values ($1, $2, $3, $4, $5, $6)", [
        userId, identifier.slice(0, 200), success, reason, meta.ip, meta.userAgent,
      ]);

    if (meta.ip) {
      const recent = await q.one<{ n: number }>(
        "select count(*)::int as n from login_events where ip = $1 and not success and created_at > now() - interval '15 minutes'",
        [meta.ip],
      );
      if ((recent?.n ?? 0) >= MAX_FAILURES_PER_IP) {
        await log(null, false, "ip_rate_limited");
        return { ok: false, reason: "rate_limited" } as const;
      }
    }

    const settings = await q.one<{ login_identifier: string }>("select login_identifier from company_settings where id = 1");
    const mode = settings?.login_identifier ?? "both";
    const user = await q.one<{
      id: string; password_hash: string; role: Role; is_active: boolean; must_change_password: boolean; locked_until: Date | null;
      failed_login_count: number;
    }>(
      `select id, password_hash, role, is_active, must_change_password, locked_until, failed_login_count from users
        where deleted_at is null and (
          ($2 in ('email', 'both') and email = $1::citext) or ($2 in ('username', 'both') and username = $1::citext))
        limit 1`,
      [identifier, mode],
    );

    if (!user) {
      await verifyPassword(await dummyHash(), password);
      await log(null, false, "unknown_user");
      return { ok: false, reason: "invalid" } as const;
    }
    if (user.locked_until && user.locked_until.getTime() > Date.now()) {
      await log(user.id, false, "locked");
      return { ok: false, reason: "locked" } as const;
    }

    const valid = await verifyPassword(user.password_hash, password);
    if (!valid) {
      const failures = user.failed_login_count + 1;
      if (failures >= MAX_FAILED_ATTEMPTS) {
        await q.query(
          `update users set failed_login_count = 0, locked_until = now() + make_interval(mins => $2) where id = $1`,
          [user.id, LOCK_MINUTES],
        );
      } else {
        await q.query("update users set failed_login_count = $2 where id = $1", [user.id, failures]);
      }
      await log(user.id, false, "bad_password");
      return { ok: false, reason: failures >= MAX_FAILED_ATTEMPTS ? "locked" : "invalid" } as const;
    }
    if (!user.is_active) {
      await log(user.id, false, "inactive");
      return { ok: false, reason: "inactive" } as const;
    }

    await q.query("update users set failed_login_count = 0, locked_until = null, last_login_at = now() where id = $1", [user.id]);
    await log(user.id, true, "ok");
    return { ok: true, user: { id: user.id, role: user.role, must_change_password: user.must_change_password } } as const;
  });
}
