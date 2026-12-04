import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { monthlyEarnings } from "@/lib/earnings";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { StatusBadge } from "@/components/admin/status-badge";
import { BarChart } from "@/components/charts/bar-chart";
import { Button } from "@/components/ui/button";
import { COMM_CHANNEL, SUB_STATUS } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/utils";

type Summary = Record<string, string | number>;

export default async function SalesHome() {
  const user = await requireRole(["sales_rep", "sales_manager"]);
  const { s, chart, followUps, expiring } = await db.asUser(user.id, async (q) => ({
    s: (await q.one<{ s: Summary }>("select app.promoter_summary($1) as s", [user.id]))!.s,
    chart: await monthlyEarnings(q, user.id),
    followUps: await q.query<{ project_id: string; business: string; channel: string; next_follow_up_at: Date }>(
      `select distinct on (pc.project_id) pc.project_id, b.name as business, pc.channel, pc.next_follow_up_at
         from project_communications pc join projects pr on pr.id = pc.project_id join businesses b on b.id = pr.business_id
        where pr.promoter_id = $1 and pc.next_follow_up_at is not null and pc.next_follow_up_at < now() + interval '3 days' and pr.deleted_at is null
        order by pc.project_id, pc.occurred_at desc limit 10`, [user.id]),
    expiring: await q.query<{ project_id: string; business: string; end_date: string; display_status: string; days_left: number }>(
      `select s.project_id, b.name as business, s.end_date, s.display_status, s.days_left from subscriptions_overview s join businesses b on b.id = s.business_id
        where s.promoter_id = $1 and s.display_status in ('expiring_soon', 'expired') order by s.end_date limit 10`, [user.id]),
  }));
  return (
    <>
      <PageHeader title={`أهلاً، ${user.full_name}`} description="أداؤك ومستحقاتك — محسوبة من العمليات المالية المسجلة فقط."
        actions={<Button asChild variant="fire" size="sm"><Link href="/sales/projects/new"><Plus /> مشروع جديد</Link></Button>} />
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="fire" label="أرباح هذا الشهر" value={formatMoney(s.earnings_month)} />
        <StatCard label="أرباح هذه السنة" value={formatMoney(s.earnings_year)} />
        <StatCard label="بانتظار الاعتماد" value={formatMoney(s.commission_pending)} tone="warning" />
        <StatCard label="معتمدة (مستحقة الصرف)" value={formatMoney(s.commission_approved)} />
        <StatCard label="إجمالي مشاريعي" value={formatNumber(s.projects_total)} />
        <StatCard label="الاشتراكات النشطة" value={formatNumber(s.projects_active)} tone="success" />
        <StatCard label="قيد التفعيل" value={formatNumber(s.projects_activation_pending)} tone="warning" />
        <StatCard label="اشتراكات جديدة" value={formatNumber(s.new_subscriptions)} hint={`تجديدات: ${formatNumber(s.renewals)}`} />
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Section title="أرباحي الشهرية"><BarChart data={chart} title="الأرباح الشهرية من العمولات (د.ع)" /></Section>
        <div className="grid content-start gap-6">
          <Section title="متابعات قريبة">
            {followUps.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد متابعات خلال الأيام القادمة.</p> : (
              <ul className="grid gap-2">{followUps.map((f) => (
                <li key={f.project_id}><Link href={`/sales/projects/${f.project_id}`} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border p-3 text-sm hover:border-primary/40">
                  <span className="font-semibold">{f.business}</span><span className={`text-xs ${new Date(f.next_follow_up_at) < new Date() ? "text-destructive" : "text-muted-foreground"}`}>{COMM_CHANNEL[f.channel]} · {formatDateTime(f.next_follow_up_at)}</span>
                </Link></li>))}</ul>
            )}
          </Section>
          <Section title="اشتراكات عملائي التي تحتاج تجديد">
            {expiring.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد اشتراكات قريبة من الانتهاء.</p> : (
              <ul className="grid gap-2">{expiring.map((e) => (
                <li key={e.project_id}><Link href={`/sales/projects/${e.project_id}`} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border p-3 text-sm hover:border-primary/40">
                  <span><span className="font-semibold">{e.business}</span><span className="block text-xs text-muted-foreground">ينتهي {formatDate(e.end_date)}</span></span><StatusBadge map={SUB_STATUS} value={e.display_status} />
                </Link></li>))}</ul>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
