import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { PROMOTER_STATUS } from "@/lib/labels";
import { formatMoney, formatNumber } from "@/lib/utils";

export default async function TeamPage() {
  const me = await requireRole(["sales_manager"]);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; full_name: string; phone: string | null; status: string; projects: number; active: number; month: string; presale: number }>(
    `select p.id, u.full_name, u.phone, p.status,
            (select count(*)::int from projects pr where pr.promoter_id = p.id and pr.deleted_at is null) as projects,
            (select count(*)::int from projects pr where pr.promoter_id = p.id and pr.status = 'active' and pr.deleted_at is null) as active,
            (select count(*)::int from projects pr where pr.promoter_id = p.id and pr.status in ('lead_new','visited','interested','awaiting_agreement','agreed') and pr.deleted_at is null) as presale,
            (select coalesce(sum(amount), 0) from commission_transactions ct where ct.promoter_id = p.id and ct.status <> 'cancelled' and ct.earned_on >= date_trunc('month', current_date)) as month
       from promoters p join users u on u.id = p.id where p.manager_id = $1 order by u.full_name`, [me.id]));
  return (
    <>
      <PageHeader title="فريقي" description="أداء المروجين التابعين لك." />
      {rows.length === 0 ? <EmptyState title="لا يوجد مروجون في فريقك" description="تربط الإدارة المروجين بك من ملف كل مروج." /> : (
        <Table>
          <THead><TR><TH>المروج</TH><TH>المشاريع</TH><TH>قيد البيع</TH><TH>نشطة</TH><TH>عمولات الشهر</TH><TH>الحالة</TH><TH /></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD className="font-semibold">{r.full_name}</TD><TD>{formatNumber(r.projects)}</TD><TD>{formatNumber(r.presale)}</TD><TD>{formatNumber(r.active)}</TD>
              <TD className="whitespace-nowrap">{formatMoney(r.month)}</TD><TD><StatusBadge map={PROMOTER_STATUS} value={r.status} /></TD><TD><WaButton phone={r.phone} label="" /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
