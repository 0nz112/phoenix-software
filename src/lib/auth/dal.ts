import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { validateSession, type SessionUser } from "./session";
import type { Role } from "./roles";

/** Data Access Layer: the single place pages and actions ask "who is this?". */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => validateSession());

export async function requireUser(opts: { allowPasswordChange?: boolean } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.must_change_password && !opts.allowPasswordChange) redirect("/account/change-password?required=1");
  return user;
}

export async function requireRole(roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/forbidden");
  return user;
}

export const getPermissions = cache(async (userId: string): Promise<Set<string>> => {
  const rows = await db.asUser(userId, (q) =>
    q.query<{ code: string }>("select code from permissions where app.has_permission(code)"),
  );
  return new Set(rows.map((r) => r.code));
});

export async function requirePermission(code: string) {
  const user = await requireUser();
  const perms = await getPermissions(user.id);
  if (!perms.has(code)) redirect("/forbidden");
  return user;
}
