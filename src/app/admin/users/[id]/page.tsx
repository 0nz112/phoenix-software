import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { ActionButton } from "@/components/admin/action-button";
import { UserFormFields } from "@/components/admin/user-form-fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";
import { resetPasswordAction, setUserActiveAction, updateUserAction } from "../actions";

type U = { id: string; full_name: string; email: string | null; username: string | null; phone: string | null; whatsapp: string | null; role: Role; is_active: boolean; must_change_password: boolean; last_login_at: Date | null; created_at: Date; manager_id: string | null };

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("users.manage");
  const data = await db.asUser(me.id, async (q) => {
    const user = await q.one<U>(
      `select u.id, u.full_name, u.email, u.username, u.phone, u.whatsapp, u.role, u.is_active, u.must_change_password, u.last_login_at, u.created_at, p.manager_id
         from users u left join promoters p on p.id = u.id where u.id = $1`, [id]);
    if (!user) return null;
    const logins = await q.query<{ id: string; succeeded: boolean; ip: string | null; user_agent: string | null; created_at: Date; reason: string | null }>(
      "select id::text, success as succeeded, ip::text as ip, user_agent, created_at, reason from login_events where user_id = $1 order by created_at desc limit 15", [id]);
    const managers = await q.query<{ id: string; full_name: string }>("select id, full_name from users where role = 'sales_manager' and is_active and id <> $1 order by full_name", [id]);
    return { user, logins, managers };
  });
  if (!data) notFound();
  const { user, logins, managers } = data;
  const canManage = me.role === "super_admin" || !["super_admin", "admin"].includes(user.role);
  const allowed: Role[] = me.role === "super_admin" ? ["super_admin", "admin", "sales_manager", "sales_rep", "customer"] : ["sales_manager", "sales_rep", "customer"];
  const isSales = user.role === "sales_rep" || user.role === "sales_manager";

  return (
    <>
      <PageHeader
        title={user.full_name}
        description={ROLE_LABELS[user.role]}
        actions={
          <>
            {isSales ? <Button asChild size="sm" variant="outline"><Link href={`/admin/promoters/${user.id}`}>ملف المروج</Link></Button> : null}
            {canManage && user.id !== me.id ? (
              <>
                <ActionButton action={resetPasswordAction} fields={{ id: user.id }} confirm="سيتم توليد كلمة مرور مؤقتة جديدة وإنهاء كل جلسات المستخدم." >إعادة تعيين كلمة المرور</ActionButton>
                <ActionButton action={setUserActiveAction} fields={{ id: user.id, active: String(!user.is_active) }} variant={user.is_active ? "destructive" : "outline"}
                  confirm={user.is_active ? "سيتم تعطيل الحساب ومنعه من الدخول فوراً." : undefined}>
                  {user.is_active ? "تعطيل الحساب" : "تفعيل الحساب"}
                </ActionButton>
              </>
            ) : null}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Section title="المعلومات">
          <DetailList items={[
            ["الحالة", user.is_active ? <Badge variant="success">مفعّل</Badge> : <Badge variant="destructive">معطّل</Badge>],
            ["البريد", <span key="e" dir="ltr">{user.email ?? "—"}</span>],
            ["اسم المستخدم", <span key="u" dir="ltr">{user.username ?? "—"}</span>],
            ["الهاتف", <span key="p" dir="ltr">{user.phone ?? "—"}</span>],
            ["آخر دخول", formatDateTime(user.last_login_at)],
            ["أُنشئ في", formatDateTime(user.created_at)],
            ["كلمة المرور", user.must_change_password ? "مؤقتة — يجب تغييرها" : "تم تعيينها من المستخدم"],
          ]} />
        </Section>
        {canManage ? (
          <Section title="تعديل الحساب">
            <ActionForm action={updateUserAction} className="sm:grid-cols-2">
              <input type="hidden" name="id" value={user.id} />
              <UserFormFields defaults={user} managers={managers} allowedRoles={allowed} />
              <div className="sm:col-span-2"><SubmitButton variant="fire">حفظ التعديلات</SubmitButton></div>
            </ActionForm>
          </Section>
        ) : null}
      </div>
      <Section title="سجل الدخول" className="mt-6">
        {logins.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد محاولات دخول بعد.</p> : (
          <Table>
            <THead><TR><TH>الوقت</TH><TH>النتيجة</TH><TH>IP</TH><TH>الجهاز</TH></TR></THead>
            <TBody>
              {logins.map((l) => (
                <TR key={l.id}>
                  <TD className="whitespace-nowrap text-xs">{formatDateTime(l.created_at)}</TD>
                  <TD>{l.succeeded ? <Badge variant="success">ناجح</Badge> : <Badge variant="destructive">فشل</Badge>}</TD>
                  <TD dir="ltr" className="text-right text-xs">{l.ip ?? "—"}</TD>
                  <TD className="max-w-64 truncate text-xs text-muted-foreground" title={l.user_agent ?? ""}>{l.user_agent ?? "—"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Section>
    </>
  );
}
