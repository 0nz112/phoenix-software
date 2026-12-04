import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { APP_STATUS } from "@/lib/labels";
import { GOVERNORATES } from "@/lib/site/constants";
import { formatDate } from "@/lib/utils";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; gov?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("applications.manage");
  const { limit, offset, page } = pageOf(sp);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; full_name: string; phone: string; governorate: string; area: string | null; age: number | null; has_sales_experience: boolean; has_transport: boolean; status: string; created_at: Date; total: number }>(
    `select id, full_name, phone, governorate, area, age, has_sales_experience, has_transport, status, created_at, count(*) over()::int as total
       from promoter_applications
      where ($1::text is null or full_name ilike '%'||$1||'%' or phone ilike '%'||$1||'%')
        and ($2::text is null or status::text = $2) and ($3::text is null or governorate = $3)
      order by (status = 'new') desc, created_at desc limit $4 offset $5`, [sp.q || null, sp.status || null, sp.gov || null, limit, offset]));
  return (
    <>
      <PageHeader title="طلبات الانضمام" description="طلبات المروجين المقدّمة من صفحة «انضم إلى الفريق»." />
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة", options: Object.fromEntries(Object.entries(APP_STATUS).map(([k, v]) => [k, v.label])), value: sp.status },
        { name: "gov", label: "المحافظة", options: Object.fromEntries(GOVERNORATES.map((g) => [g, g])), value: sp.gov },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا توجد طلبات" description="ستظهر هنا الطلبات القادمة من صفحة الانضمام." /> : (
        <Table>
          <THead><TR><TH>المتقدم</TH><TH>المحافظة</TH><TH>العمر</TH><TH>خبرة مبيعات</TH><TH>وسيلة نقل</TH><TH>التاريخ</TH><TH>الحالة</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link href={`/admin/applications/${r.id}`} className="font-semibold hover:text-primary">{r.full_name}</Link><span dir="ltr" className="block text-xs text-muted-foreground">{r.phone}</span></TD>
              <TD className="text-sm">{r.governorate}{r.area ? ` — ${r.area}` : ""}</TD>
              <TD>{r.age ?? "—"}</TD>
              <TD>{r.has_sales_experience ? "نعم" : "لا"}</TD>
              <TD>{r.has_transport ? "نعم" : "لا"}</TD>
              <TD className="text-xs">{formatDate(r.created_at)}</TD>
              <TD><StatusBadge map={APP_STATUS} value={r.status} /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status, gov: sp.gov }} />
    </>
  );
}
