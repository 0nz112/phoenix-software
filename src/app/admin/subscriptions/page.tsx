import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { CYCLE, SUB_STATUS } from "@/lib/labels";
import { cn, formatDate, formatMoney, formatNumber } from "@/lib/utils";

export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; product?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("subscriptions.manage");
  const { limit, offset, page } = pageOf(sp);
  const { rows, counts, products } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<{ id: string; code: string; business: string; owner: string; product: string; promoter: string | null; price: string; billing_cycle: string; end_date: string; days_left: number; display_status: string; total: number }>(
      `select s.id, s.code, b.name as business, c.full_name as owner, p.name as product, u.full_name as promoter, s.price, s.billing_cycle, s.end_date, s.days_left, s.display_status, count(*) over()::int as total
         from subscriptions_overview s join businesses b on b.id = s.business_id join customers c on c.id = s.customer_id join products p on p.id = s.product_id left join users u on u.id = s.promoter_id
        where ($1::text is null or b.name ilike '%'||$1||'%' or c.full_name ilike '%'||$1||'%' or s.code ilike '%'||$1||'%' or c.phone ilike '%'||$1||'%')
          and ($2::text is null or s.display_status = $2) and ($3::uuid is null or s.product_id = $3)
        order by case s.display_status when 'expiring_soon' then 0 when 'expired' then 1 when 'pending' then 2 else 3 end, s.end_date
        limit $4 offset $5`, [sp.q || null, sp.status || null, sp.product || null, limit, offset]),
    counts: (await q.one<Record<string, number>>(`select count(*) filter (where display_status in ('active','expiring_soon'))::int as active, count(*) filter (where display_status = 'expiring_soon')::int as expiring,
        count(*) filter (where display_status = 'expired')::int as expired, count(*) filter (where display_status = 'pending')::int as pending from subscriptions_overview`))!,
    products: await q.query<{ id: string; name: string }>("select id, name from products where deleted_at is null order by sort_order"),
  }));
  return (
    <>
      <PageHeader title="الاشتراكات" description="متابعة الاشتراكات وتواريخ الانتهاء والتجديد." />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="نشطة" value={formatNumber(counts.active)} tone="success" />
        <StatCard label="تنتهي قريباً" value={formatNumber(counts.expiring)} tone="warning" />
        <StatCard label="منتهية" value={formatNumber(counts.expired)} tone="danger" />
        <StatCard label="بانتظار الدفع الأول" value={formatNumber(counts.pending)} />
      </section>
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة", options: Object.fromEntries(Object.entries(SUB_STATUS).map(([k, v]) => [k, v.label])), value: sp.status },
        { name: "product", label: "المنتج", options: Object.fromEntries(products.map((p) => [p.id, p.name])), value: sp.product },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا توجد اشتراكات" description="يُنشأ الاشتراك عند اعتماد مشروع." /> : (
        <Table>
          <THead><TR><TH>الاشتراك</TH><TH>النظام</TH><TH>المروج</TH><TH>السعر</TH><TH>ينتهي</TH><TH>متبقٍ</TH><TH>الحالة</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link href={`/admin/subscriptions/${r.id}`} className="font-semibold hover:text-primary">{r.business}</Link><span className="block text-xs text-muted-foreground">{r.code} · {r.owner}</span></TD>
              <TD className="text-sm">{r.product}</TD>
              <TD className="text-sm">{r.promoter ?? "—"}</TD>
              <TD className="whitespace-nowrap text-sm">{formatMoney(r.price)} <span className="text-xs text-muted-foreground">/ {CYCLE[r.billing_cycle]}</span></TD>
              <TD className="whitespace-nowrap text-xs">{formatDate(r.end_date)}</TD>
              <TD className={cn("text-sm tabular", r.days_left < 0 ? "text-destructive" : r.days_left <= 7 ? "text-warning" : "")}>{r.display_status === "pending" ? "—" : `${r.days_left} يوم`}</TD>
              <TD><StatusBadge map={SUB_STATUS} value={r.display_status} /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status, product: sp.product }} />
    </>
  );
}
