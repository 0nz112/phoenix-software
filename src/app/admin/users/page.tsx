import Link from "next/link";
import { KeyRound, UserPlus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { DialogForm } from "@/components/admin/dialog-form";
import { UserFormFields } from "@/components/admin/user-form-fields";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/utils";
import { createUserAction } from "./actions";

type Row = { id: string; full_name: string; email: string | null; username: string | null; phone: string | null; role: Role; is_active: boolean; last_login_at: Date | null; total: number };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("users.manage");
  const { limit, offset, page } = pageOf(sp);
  const { rows, managers } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<Row>(
      `select id, full_name, email, username, phone, role, is_active, last_login_at, count(*) over()::int as total
         from users
        where deleted_at is null
          and ($1::text is null or full_name ilike '%'||$1||'%' or email::text ilike '%'||$1||'%' or username::text ilike '%'||$1||'%' or phone ilike '%'||$1||'%')
          and ($2::text is null or role::text = $2)
          and ($3::text is null or is_active = ($3 = 'active'))
        order by created_at desc limit $4 offset $5`,
      [sp.q || null, sp.role || null, sp.status || null, limit, offset],
    ),
    managers: await q.query<{ id: string; full_name: string }>("select id, full_name from users where role = 'sales_manager' and is_active order by full_name"),
  }));
  const allowed: Role[] = me.role === "super_admin" ? ["admin", "sales_manager", "sales_rep", "customer", "super_admin"] : ["sales_manager", "sales_rep", "customer"];

  return (
    <>
      <PageHeader
        title="المستخدمون والصلاحيات"
        description="إنشاء الحسابات وتحديد الأدوار. كل حساب جديد يُطلب منه تغيير كلمة المرور عند أول دخول."
        actions={
          <>
            {me.role === "super_admin" ? <Button asChild variant="outline" size="sm"><Link href="/admin/users/permissions"><KeyRound /> مصفوفة الصلاحيات</Link></Button> : null}
            <DialogForm trigger={<><UserPlus /> مستخدم جديد</>} triggerProps={{ variant: "fire" }} title="إنشاء حساب جديد" action={createUserAction} submitLabel="إنشاء الحساب" wide>
              <UserFormFields managers={managers} allowedRoles={allowed} create />
            </DialogForm>
          </>
        }
      />
      <Toolbar q={sp.q} filters={[
        { name: "role", label: "الدور", options: ROLE_LABELS, value: sp.role },
        { name: "status", label: "الحالة", options: { active: "مفعّل", inactive: "معطّل" }, value: sp.status },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا يوجد مستخدمون مطابقون" /> : (
        <Table>
          <THead><TR><TH>الاسم</TH><TH>الدخول</TH><TH>الدور</TH><TH>الحالة</TH><TH>آخر دخول</TH></TR></THead>
          <TBody>
            {rows.map((u) => (
              <TR key={u.id}>
                <TD><Link href={`/admin/users/${u.id}`} className="font-semibold hover:text-primary">{u.full_name}</Link>{u.phone ? <span dir="ltr" className="block text-xs text-muted-foreground">{u.phone}</span> : null}</TD>
                <TD dir="ltr" className="text-right text-xs">{u.email ?? u.username}</TD>
                <TD><Badge variant={u.role === "super_admin" || u.role === "admin" ? "default" : "secondary"}>{ROLE_LABELS[u.role]}</Badge></TD>
                <TD>{u.is_active ? <Badge variant="success">مفعّل</Badge> : <Badge variant="destructive">معطّل</Badge>}</TD>
                <TD className="text-xs text-muted-foreground">{u.last_login_at ? formatDate(u.last_login_at) : "لم يدخل بعد"}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, role: sp.role, status: sp.status }} />
    </>
  );
}
