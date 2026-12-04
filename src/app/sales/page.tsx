import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { formatMoney, formatNumber } from "@/lib/utils";

type Summary = Record<string, string | number>;

export default async function SalesHome() {
  const user = await requireRole(["sales_rep", "sales_manager"]);
  const s = await db.asUser(user.id, async (q) => (await q.one<{ s: Summary }>("select app.promoter_summary($1) as s", [user.id]))!.s);
  return (
    <>
      <PageHeader title={`أهلاً، ${user.full_name}`} description="أداؤك ومستحقاتك — محسوبة من العمليات المالية المسجلة فقط." />
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="إجمالي مشاريعي" value={formatNumber(s.projects_total)} />
        <StatCard label="المشاريع النشطة" value={formatNumber(s.projects_active)} tone="success" />
        <StatCard label="قيد التفعيل" value={formatNumber(s.projects_activation_pending)} tone="warning" />
        <StatCard label="المنتهية" value={formatNumber(s.projects_ended)} />
        <StatCard label="اشتراكات جديدة" value={formatNumber(s.new_subscriptions)} />
        <StatCard label="اشتراكات مجددة" value={formatNumber(s.renewals)} />
        <StatCard tone="fire" label="أرباح هذا الشهر" value={formatMoney(s.earnings_month)} />
        <StatCard label="أرباح هذه السنة" value={formatMoney(s.earnings_year)} />
      </section>
      <h2 className="mb-3 mt-8 font-display text-lg font-semibold">العمولات</h2>
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="إجمالي العمولات" value={formatMoney(s.commission_total)} />
        <StatCard label="بانتظار الاعتماد" value={formatMoney(s.commission_pending)} tone="warning" />
        <StatCard label="معتمدة (مستحقة الصرف)" value={formatMoney(s.commission_approved)} />
        <StatCard label="مدفوعة" value={formatMoney(s.commission_paid)} tone="success" />
      </section>
    </>
  );
}
