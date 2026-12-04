import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/utils";

const ENTITY: Record<string, string> = {
  users: "مستخدم", promoters: "مروج", promoter_contracts: "عقد مروج", customers: "عميل", projects: "مشروع", products: "منتج", product_plans: "باقة",
  subscriptions: "اشتراك", invoices: "فاتورة", payments: "دفعة", subscription_renewals: "تجديد", commission_transactions: "عمولة", promoter_payouts: "صرف مستحقات",
  expenses: "مصروف", support_tickets: "طلب دعم", company_settings: "الإعدادات", notification_templates: "قالب رسالة", role_permissions: "صلاحية", leads: "طلب CRM",
};
const ACTION: Record<string, { l: string; t: "success" | "warning" | "destructive" }> = { insert: { l: "إنشاء", t: "success" }, update: { l: "تعديل", t: "warning" }, delete: { l: "حذف", t: "destructive" } };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ q?: string; entity?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("audit.view");
  const { limit, offset, page } = pageOf(sp, 40);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; action: string; entity_type: string; entity_id: string | null; actor: string | null; changes: Record<string, unknown> | null; created_at: Date; total: number }>(
    `select a.id::text, a.action, a.entity_type, a.entity_id, u.full_name as actor, a.changes, a.created_at, count(*) over()::int as total
       from activity_logs a left join users u on u.id = a.actor_id
      where ($1::text is null or a.entity_type = $1) and ($2::text is null or u.full_name ilike '%'||$2||'%' or a.entity_id = $2)
      order by a.created_at desc limit $3 offset $4`, [sp.entity || null, sp.q || null, limit, offset]));
  return (
    <>
      <PageHeader title="سجل النشاط" description="كل تغيير مهم يُسجَّل تلقائياً من قاعدة البيانات ولا يمكن تعديله أو حذفه." />
      <Toolbar q={sp.q} filters={[{ name: "entity", label: "النوع", options: ENTITY, value: sp.entity }]} />
      {rows.length === 0 ? <EmptyState title="لا يوجد نشاط" /> : (
        <Table>
          <THead><TR><TH>الوقت</TH><TH>المستخدم</TH><TH>الإجراء</TH><TH>العنصر</TH><TH>الحقول المتغيرة</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD className="whitespace-nowrap text-xs">{formatDateTime(r.created_at)}</TD>
              <TD className="text-sm">{r.actor ?? "النظام"}</TD>
              <TD><Badge variant={ACTION[r.action]?.t ?? "secondary"}>{ACTION[r.action]?.l ?? r.action}</Badge></TD>
              <TD className="text-sm">{ENTITY[r.entity_type] ?? r.entity_type}<span dir="ltr" className="block text-[10px] text-muted-foreground">{r.entity_id?.slice(0, 8)}</span></TD>
              <TD dir="ltr" className="max-w-md truncate text-right text-xs text-muted-foreground" title={r.changes ? JSON.stringify(r.changes) : ""}>{r.changes ? Object.keys(r.changes).filter((k) => !["updated_at", "password_hash"].includes(k)).join(", ") : "—"}</TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, entity: sp.entity }} />
    </>
  );
}
