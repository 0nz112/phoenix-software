import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { GOVERNORATES } from "@/lib/site/constants";
import { formatDate, formatNumber } from "@/lib/utils";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; gov?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("customers.manage");
  const { limit, offset, page } = pageOf(sp);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; code: string; full_name: string; phone: string; governorate: string | null; businesses: number; active: number; has_portal: boolean; promoter: string | null; created_at: Date; total: number }>(
    `select c.id, c.code, c.full_name, c.phone, c.governorate, c.user_id is not null as has_portal, u.full_name as promoter, c.created_at,
            (select count(*)::int from businesses b where b.customer_id = c.id and b.deleted_at is null) as businesses,
            (select count(*)::int from subscriptions s where s.customer_id = c.id and s.status = 'active') as active,
            count(*) over()::int as total
       from customers c left join users u on u.id = c.promoter_id
      where c.deleted_at is null
        and ($1::text is null or c.full_name ilike '%'||$1||'%' or c.phone ilike '%'||$1||'%' or c.code ilike '%'||$1||'%')
        and ($2::text is null or c.governorate = $2)
      order by c.created_at desc limit $3 offset $4`, [sp.q || null, sp.gov || null, limit, offset]));
  return (
    <>
      <PageHeader title="العملاء" description="أصحاب المشاريع ونشاطاتهم التجارية واشتراكاتهم." />
      <Toolbar q={sp.q} filters={[{ name: "gov", label: "المحافظة", options: Object.fromEntries(GOVERNORATES.map((g) => [g, g])), value: sp.gov }]} />
      {rows.length === 0 ? <EmptyState title="لا يوجد عملاء بعد" description="يُنشأ العميل تلقائياً عند تسجيل مشروع جديد." /> : (
        <Table>
          <THead><TR><TH>العميل</TH><TH>الهاتف</TH><TH>المحافظة</TH><TH>المشاريع</TH><TH>اشتراكات نشطة</TH><TH>المروج</TH><TH>البوابة</TH><TH>منذ</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link href={`/admin/customers/${r.id}`} className="font-semibold hover:text-primary">{r.full_name}</Link><span className="block text-xs text-muted-foreground">{r.code}</span></TD>
              <TD dir="ltr" className="text-right text-sm">{r.phone}</TD>
              <TD className="text-sm">{r.governorate ?? "—"}</TD>
              <TD>{formatNumber(r.businesses)}</TD>
              <TD>{formatNumber(r.active)}</TD>
              <TD className="text-sm">{r.promoter ?? "—"}</TD>
              <TD>{r.has_portal ? <Badge variant="success">مفعّلة</Badge> : <Badge variant="secondary">لا</Badge>}</TD>
              <TD className="text-xs">{formatDate(r.created_at)}</TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, gov: sp.gov }} />
    </>
  );
}
