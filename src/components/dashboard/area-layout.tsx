import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { DashboardShell } from "./shell";
import type { NavSection } from "./nav";

/** Server wrapper: enforces the role on the server, then renders the shell. */
export async function AreaLayout({
  roles,
  nav,
  areaLabel,
  children,
}: {
  roles: Role[];
  nav: NavSection[];
  areaLabel: string;
  children: React.ReactNode;
}) {
  const user = await requireRole(roles);
  const unread = await db.asUser(user.id, async (q) =>
    (await q.one<{ n: number }>("select count(*)::int as n from notifications where read_at is null"))?.n ?? 0,
  );
  return (
    <DashboardShell nav={nav} areaLabel={areaLabel} user={{ full_name: user.full_name, roleLabel: ROLE_LABELS[user.role] }} unread={unread}>
      {children}
    </DashboardShell>
  );
}
