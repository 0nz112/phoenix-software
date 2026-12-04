import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { PageHeader } from "@/components/dashboard/stat-card";
import { PermissionToggle } from "@/components/admin/permission-toggle";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

const ROLES = ["admin", "sales_manager", "sales_rep"] as const;

export default async function PermissionsPage() {
  const me = await requireRole(["super_admin"]);
  const { perms, granted } = await db.asUser(me.id, async (q) => ({
    perms: await q.query<{ code: string; group_name: string; description: string }>("select code, group_name, description from permissions order by group_name, code"),
    granted: new Set((await q.query<{ k: string }>("select role || ':' || permission as k from role_permissions")).map((r) => r.k)),
  }));
  return (
    <>
      <PageHeader title="مصفوفة الصلاحيات" description="المدير العام يملك كل الصلاحيات دائماً. تُطبَّق الصلاحيات على الخادم وقاعدة البيانات وليس بإخفاء الأزرار فقط." />
      <Table>
        <THead><TR><TH>الصلاحية</TH>{ROLES.map((r) => <TH key={r} className="text-center">{ROLE_LABELS[r]}</TH>)}</TR></THead>
        <TBody>
          {perms.map((p) => (
            <TR key={p.code}>
              <TD><p className="font-medium">{p.description}</p><p dir="ltr" className="text-right text-xs text-muted-foreground">{p.code}</p></TD>
              {ROLES.map((r) => (
                <TD key={r} className="text-center"><PermissionToggle role={r} permission={p.code} enabled={granted.has(`${r}:${p.code}`)} /></TD>
              ))}
            </TR>
          ))}
        </TBody>
      </Table>
    </>
  );
}
