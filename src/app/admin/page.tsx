import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { formatMoney, formatNumber } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

type Kpis = {
  customers: number; projects: number; active: number; expired: number; expiring: number; pending: number;
};
type Finance = {
  collected_revenue: string; receivables: string; commissions_accrued: string; commissions_paid: string;
  commissions_payable: string; expenses: string; net_profit: string; ledger_intact: boolean;
};

export default async function AdminHome() {
  const user = await requireRole(["super_admin", "admin"]);
  const { kpis, finance, alerts } = await db.asUser(user.id, async (q) => {
    const kpis = (await q.one<Kpis>(`
      select (select count(*)::int from customers where deleted_at is null) as customers,
             (select count(*)::int from projects where deleted_at is null) as projects,
             (select count(*)::int from subscriptions_overview where display_status in ('active', 'expiring_soon')) as active,
             (select count(*)::int from subscriptions where status = 'expired') as expired,
             (select count(*)::int from subscriptions_overview where display_status = 'expiring_soon') as expiring,
             (select count(*)::int from subscriptions where status = 'pending') as pending`))!;
    const finance = (await q.one<{ s: Finance }>(
      "select app.financial_summary(date_trunc('month', current_date)::date, current_date) as s"))!.s;
    const alerts = await q.query<{ id: string; title: string; body: string; created_at: Date }>(
      "select id, title, body, created_at from notifications where read_at is null order by created_at desc limit 6");
    return { kpis, finance, alerts };
  });

  return (
    <>
      <PageHeader title={`أهلاً، ${user.full_name}`} description="نظرة عامة على أداء الشركة — جميع الأرقام من البيانات الفعلية." />

      <section aria-label="مؤشرات التشغيل" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="إجمالي العملاء" value={formatNumber(kpis.customers)} />
        <StatCard label="إجمالي المشاريع" value={formatNumber(kpis.projects)} />
        <StatCard label="الاشتراكات النشطة" value={formatNumber(kpis.active)} tone="success" />
        <StatCard label="تنتهي قريباً" value={formatNumber(kpis.expiring)} tone="warning" hint={`منتهية: ${formatNumber(kpis.expired)} · قيد التفعيل: ${formatNumber(kpis.pending)}`} />
      </section>

      <h2 className="mb-3 mt-8 font-display text-lg font-semibold">المالية — الشهر الحالي</h2>
      <section aria-label="المؤشرات المالية" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="fire" label="الإيرادات المحصّلة" value={formatMoney(finance.collected_revenue)} />
        <StatCard label="مستحقات على العملاء" value={formatMoney(finance.receivables)} hint="فواتير صادرة غير مدفوعة" />
        <StatCard label="عمولات المروجين (المستحقة)" value={formatMoney(finance.commissions_accrued)} hint={`غير مصروفة: ${formatMoney(finance.commissions_payable)}`} />
        <StatCard label="المصروفات" value={formatMoney(finance.expenses)} />
        <StatCard
          className="col-span-2"
          tone={Number(finance.net_profit) >= 0 ? "success" : "danger"}
          label="صافي الربح = المحصّل − العمولات − المصروفات"
          value={formatMoney(finance.net_profit)}
        />
        <StatCard label="عمولات مصروفة" value={formatMoney(finance.commissions_paid)} />
        <StatCard
          label="سلامة السجل المالي"
          value={finance.ledger_intact ? "سليم ✓" : "تحذير!"}
          tone={finance.ledger_intact ? "success" : "danger"}
          hint="تحقق تلقائي من سلسلة التواقيع"
        />
      </section>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>التنبيهات الأخيرة</CardTitle>
          <CardDescription>تنبيهات التجديد والدفعات والطلبات الجديدة.</CardDescription>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <EmptyState title="لا توجد تنبيهات جديدة" description="ستظهر هنا تنبيهات انتهاء الاشتراكات والدفعات والطلبات." />
          ) : (
            <ul className="divide-y divide-border">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-sm text-muted-foreground">{a.body}</p>
                  </div>
                  <Badge variant="secondary">جديد</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
