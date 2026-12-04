import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { TICKET_PRIORITY, TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";
import { formatDateTime, formatNumber } from "@/lib/utils";

export default async function AdminTickets({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; type?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("tickets.manage");
  const { limit, offset, page } = pageOf(sp);
  const { rows, c } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<{ id: string; number: string; type: string; subject: string; status: string; priority: string; customer: string; assignee: string | null; updated_at: Date; total: number }>(
      `select t.id, t.number, t.type, t.subject, t.status, t.priority, c.full_name as customer, a.full_name as assignee, t.updated_at, count(*) over()::int as total
         from support_tickets t join customers c on c.id = t.customer_id left join users a on a.id = t.assigned_to
        where ($1::text is null or t.subject ilike '%'||$1||'%' or t.number ilike '%'||$1||'%' or c.full_name ilike '%'||$1||'%')
          and (($2::text is null and t.status not in ('closed')) or t.status::text = $2) and ($3::text is null or t.type::text = $3)
        order by case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end, t.updated_at desc limit $4 offset $5`,
      [sp.q || null, sp.status || null, sp.type || null, limit, offset]),
    c: (await q.one<Record<string, number>>(`select count(*) filter (where status = 'open')::int as open, count(*) filter (where status = 'in_progress')::int as progress,
        count(*) filter (where type = 'renewal_request' and status in ('open','in_progress'))::int as renewals, count(*) filter (where priority = 'urgent' and status not in ('resolved','closed'))::int as urgent from support_tickets`))!,
  }));
  return (
    <>
      <PageHeader title="الدعم الفني" description="طلبات العملاء: دعم فني، تعديلات، تجديدات، فواتير." />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="مفتوحة" value={formatNumber(c.open)} tone="fire" />
        <StatCard label="قيد المعالجة" value={formatNumber(c.progress)} />
        <StatCard label="طلبات تجديد" value={formatNumber(c.renewals)} tone="warning" />
        <StatCard label="عاجلة" value={formatNumber(c.urgent)} tone="danger" />
      </section>
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة (افتراضياً غير المغلقة)", options: Object.fromEntries(Object.entries(TICKET_STATUS).map(([k, v]) => [k, v.label])), value: sp.status },
        { name: "type", label: "النوع", options: TICKET_TYPE, value: sp.type },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا توجد طلبات" /> : (
        <Table>
          <THead><TR><TH>الطلب</TH><TH>العميل</TH><TH>النوع</TH><TH>الأهمية</TH><TH>المسؤول</TH><TH>آخر تحديث</TH><TH>الحالة</TH></TR></THead>
          <TBody>{rows.map((t) => (
            <TR key={t.id}>
              <TD><Link href={`/admin/tickets/${t.id}`} className="font-semibold hover:text-primary">{t.subject}</Link><span className="block text-xs text-muted-foreground">{t.number}</span></TD>
              <TD className="text-sm">{t.customer}</TD><TD className="text-sm">{TICKET_TYPE[t.type]}</TD>
              <TD><StatusBadge map={TICKET_PRIORITY} value={t.priority} /></TD><TD className="text-sm">{t.assignee ?? "—"}</TD>
              <TD className="whitespace-nowrap text-xs">{formatDateTime(t.updated_at)}</TD><TD><StatusBadge map={TICKET_STATUS} value={t.status} /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status, type: sp.type }} />
    </>
  );
}
