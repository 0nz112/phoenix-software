export const ROLES = ["super_admin", "admin", "sales_manager", "sales_rep", "customer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "مدير عام",
  admin: "مدير",
  sales_manager: "مدير مبيعات",
  sales_rep: "مروّج ميداني",
  customer: "عميل",
};

export const ADMIN_ROLES: Role[] = ["super_admin", "admin"];
export const SALES_ROLES: Role[] = ["sales_manager", "sales_rep"];

/** Landing area per role after sign-in. */
export function homeForRole(role: Role) {
  if (role === "super_admin" || role === "admin") return "/admin";
  if (role === "sales_manager" || role === "sales_rep") return "/sales";
  return "/portal";
}

/** Only relative, same-site paths are accepted as post-login redirects. */
export function safeNext(next: string | null | undefined, fallback: string) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
