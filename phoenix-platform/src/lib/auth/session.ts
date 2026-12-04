import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import type { Role } from "./roles";
import { generateToken, hashToken } from "./tokens";

const SESSION_DAYS = 30;
const RENEW_WITHIN_DAYS = 15;
const SECURE = process.env.NODE_ENV === "production";
/** "__Host-" binds the cookie to this exact origin over HTTPS. */
export const SESSION_COOKIE = SECURE ? "__Host-phx_session" : "phx_session";

export type SessionUser = {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string;
  role: Role;
  must_change_password: boolean;
  avatar_path: string | null;
};

export async function requestMeta() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || h.get("x-real-ip") || null;
  return { ip: ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null, userAgent: h.get("user-agent")?.slice(0, 400) ?? null };
}

export async function createSession(userId: string) {
  const token = generateToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const { ip, userAgent } = await requestMeta();
  await db.asSystem((q) =>
    q.query("insert into sessions (id, user_id, expires_at, ip, user_agent) values ($1, $2, $3, $4, $5)", [
      hashToken(token), userId, expires, ip, userAgent,
    ]),
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SECURE,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** Returns the signed-in user, or null. Expired, revoked or deactivated sessions are rejected. */
export async function validateSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const id = hashToken(token);
  return db.asSystem(async (q) => {
    const row = await q.one<SessionUser & { expires_at: Date }>(
      `select u.id, u.email, u.username, u.full_name, u.role, u.must_change_password, u.avatar_path, s.expires_at
         from sessions s join users u on u.id = s.user_id
        where s.id = $1 and s.expires_at > now() and u.is_active and u.deleted_at is null`,
      [id],
    );
    if (!row) return null;
    // Sliding expiry: extend in the DB when close to expiring (cookie is refreshed on next sign-in/action).
    if (row.expires_at.getTime() - Date.now() < RENEW_WITHIN_DAYS * 864e5) {
      await q.query("update sessions set expires_at = now() + interval '30 days', last_seen_at = now() where id = $1", [id]);
    }
    return {
      id: row.id, email: row.email, username: row.username, full_name: row.full_name,
      role: row.role, must_change_password: row.must_change_password, avatar_path: row.avatar_path,
    };
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.asSystem((q) => q.query("delete from sessions where id = $1", [hashToken(token)]));
  }
  jar.delete(SESSION_COOKIE);
}

export async function destroyOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await db.asSystem((q) =>
    q.query("delete from sessions where user_id = $1 and id <> $2", [userId, token ? hashToken(token) : ""]),
  );
}
