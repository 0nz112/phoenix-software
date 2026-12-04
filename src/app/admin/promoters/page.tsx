import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Toolbar } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PROMOTER_STATUS } from "@/lib/labels";
import { formatMoney, formatNumber } from "@/lib/utils";
import { GOVERNORATES } from "@/lib/site/constants";

type Row = { id: string; code: string; full_name: string; phone: string | null; governorate: string | null; status: string; manager: string | null;
  contract: string | null; active_subs: number; projects: number; earned: string; payable: string };

export default async function PromotersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; gov?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("promoters.manage");
  const rows = await db.asUser(me.id, (q) => q.query<Row>(
    `select p.id, p.code, u.full_name, u.phone, p.governorate, p.status, m.full_name as manager,
            (select case c.first_sale_type when 'percent' then c.first_sale_value::int || '% / ' else to_char(c.first_sale_value, 'FM999,999,999') || ' د.ع / ' end
                    || c.renewal_percent::int || '% تجديد'
               from promoter_contracts c where c.promoter_id = p.id and c.effective_from <= current_date and (c.effective_to is null or c.effective_to >= current_date)) as contract,
            (select count(*)::int from subscriptions s where s.promoter_id = p.id and s.status = 'active') as active_subs,
            (select count(*)::int from projects pr where pr.promoter_id = p.id and pr.deleted_at is null) as projects,
            (select coalesce(sum(amount), 0) from commission_transactions ct where ct.promoter_id = p.id and ct.status <> 'cancelled') as earned,
            (select coalesce(sum(amount), 0) from commission_transactions ct where ct.promoter_id = p.id and ct.status in ('pending', 'approved')) as payable
       from promoters p join users u on u.id = p.id left join users m on m.id = p.manager_id
      where ($1::text is null or u.full_name ilike '%'||$1||'%' or p.code ilike '%'||$1||'%' or u.phone ilike '%'||$1||'%')
        and ($2::text is null or p.status = $2) and ($3::text is null or p.governorate = $3)
      order by p.status, u.full_name`, [sp.q || null, sp.status || null, sp.gov || null]));
  return (
    <>
      <PageHeader title="المروجون" description="فريق المبيعات الميداني، عقودهم الحالية وأداؤهم."
        actions={<Button asChild variant="fire" size="sm"><Link href="/admin/users?role=sales_rep">إضافة مروج من المستخدمين</Link></Button>} />
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة", options: { active: "نشط", suspended: "موقوف", terminated: "منتهي الخدمة" }, value: sp.status },
        { name: "gov", label: "المحافظة", options: Object.fromEntries(GOVERNORATES.map((g) => [g, g])), value: sp.gov },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا يوجد مروجون بعد" description="أنشئ حساباً بدور «مروج» من صفحة المستخدمين، أو حوّل طلب انضمام مقبول." /> : (
        <Table>
          <THead><TR><TH>المروج</TH><TH>المحافظة</TH><TH>المدير</TH><TH>العقد الحالي</TH><TH>المشاريع</TH><TH>نشطة</TH><TH>إجمالي العمولات</TH><TH>غير مصروف</TH><TH>الحالة</TH></TR></THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                <TD><Link href={`/admin/promoters/${r.id}`} className="font-semibold hover:text-primary">{r.full_name}</Link><span className="block text-xs text-muted-foreground">{r.code}</span></TD>
                <TD className="text-sm">{r.governorate ?? "—"}</TD>
                <TD className="text-sm">{r.manager ?? "—"}</TD>
                <TD className="whitespace-nowrap text-xs">{r.contract ?? <span className="text-warning">بدون عقد</span>}</TD>
                <TD>{formatNumber(r.projects)}</TD>
                <TD>{formatNumber(r.active_subs)}</TD>
                <TD className="whitespace-nowrap">{formatMoney(r.earned)}</TD>
                <TD className="whitespace-nowrap">{formatMoney(r.payable)}</TD>
                <TD><StatusBadge map={PROMOTER_STATUS} value={r.status} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
