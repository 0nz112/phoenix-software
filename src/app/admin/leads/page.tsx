import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/labels";
import { formatDate, formatNumber } from "@/lib/utils";

type Row = { id: string; full_name: string; phone: string; business_name: string | null; requested_service: string | null; governorate: string | null; source: string; status: string; assignee: string | null; created_at: Date; total: number };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; source?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("leads.manage");
  const { limit, offset, page } = pageOf(sp);
  const { rows, counts } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<Row>(
      `select l.id, l.full_name, l.phone, l.business_name, l.requested_service, l.governorate, l.source, l.status, u.full_name as assignee, l.created_at, count(*) over()::int as total
         from leads l left join users u on u.id = l.assigned_to
        where l.deleted_at is null
          and ($1::text is null or l.full_name ilike '%'||$1||'%' or l.phone ilike '%'||$1||'%' or l.business_name ilike '%'||$1||'%')
          and ($2::text is null or l.status::text = $2) and ($3::text is null or l.source::text = $3)
        order by (l.status = 'new') desc, l.created_at desc limit $4 offset $5`, [sp.q || null, sp.status || null, sp.source || null, limit, offset]),
    counts: (await q.one<{ new: number; open: number; converted: number; month: number }>(
      `select count(*) filter (where status = 'new')::int as new, count(*) filter (where status in ('contacted','qualified','proposal'))::int as open,
              count(*) filter (where status = 'converted')::int as converted, count(*) filter (where created_at >= date_trunc('month', now()))::int as month
         from leads where deleted_at is null`))!,
  }));
  return (
    <>
      <PageHeader title="الطلبات والعملاء المحتملون (CRM)" description="كل طلب من الموقع يصل هنا. تابع، دوّن الملاحظات، وحوّله إلى مشروع." />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="طلبات جديدة" value={formatNumber(counts.new)} tone="fire" />
        <StatCard label="قيد المتابعة" value={formatNumber(counts.open)} />
        <StatCard label="تحولت لمشاريع" value={formatNumber(counts.converted)} tone="success" />
        <StatCard label="طلبات هذا الشهر" value={formatNumber(counts.month)} />
      </section>
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة", options: Object.fromEntries(Object.entries(LEAD_STATUS).map(([k, v]) => [k, v.label])), value: sp.status },
        { name: "source", label: "المصدر", options: LEAD_SOURCE, value: sp.source },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا توجد طلبات" description="ستظهر هنا طلبات «اطلب نظامك» من الموقع." /> : (
        <Table>
          <THead><TR><TH>العميل</TH><TH>النظام المطلوب</TH><TH>المحافظة</TH><TH>المصدر</TH><TH>المسؤول</TH><TH>التاريخ</TH><TH>الحالة</TH><TH /></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link href={`/admin/leads/${r.id}`} className="font-semibold hover:text-primary">{r.full_name}</Link><span className="block text-xs text-muted-foreground">{r.business_name}</span></TD>
              <TD className="text-sm">{r.requested_service ?? "—"}</TD>
              <TD className="text-sm">{r.governorate ?? "—"}</TD>
              <TD className="text-xs">{LEAD_SOURCE[r.source] ?? r.source}</TD>
              <TD className="text-sm">{r.assignee ?? "—"}</TD>
              <TD className="whitespace-nowrap text-xs">{formatDate(r.created_at)}</TD>
              <TD><StatusBadge map={LEAD_STATUS} value={r.status} /></TD>
              <TD><WaButton phone={r.phone} label="" text={`مرحباً ${r.full_name}، معك فريق Phoenix بخصوص طلبك${r.requested_service ? ` لـ ${r.requested_service}` : ""}.`} /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status, source: sp.source }} />
    </>
  );
}
