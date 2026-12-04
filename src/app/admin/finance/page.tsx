import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { parseFilters, runReport } from "@/lib/reports";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { BarChart } from "@/components/charts/bar-chart";
import { formatMoney } from "@/lib/utils";
import { FinanceNav, RangeForm } from "./finance-nav";

type F = Record<string, string | boolean>;

export default async function FinancePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requirePermission("finance.view");
  const f = parseFilters(sp);
  const year = parseFilters({ from: `${f.to.slice(0, 4)}-01-01`, to: f.to });
  const { s, monthly, byProduct } = await db.asUser(me.id, async (q) => ({
    s: (await q.one<{ s: F }>("select app.financial_summary($1, $2) as s", [f.from, f.to]))!.s,
    monthly: (await runReport(q, "financial", year))!,
    byProduct: (await runReport(q, "products", f))!,
  }));
  return (
    <>
      <PageHeader title="المالية" description="كل الأرقام محسوبة من السجل المالي غير القابل للتعديل." />
      <FinanceNav active="/admin/finance" />
      <RangeForm from={f.from} to={f.to} />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="fire" label="الإيرادات المحصّلة" value={formatMoney(s.collected_revenue as string)} />
        <StatCard label="الإيرادات المسجلة (فواتير)" value={formatMoney(s.recorded_revenue as string)} />
        <StatCard label="مستحقات على العملاء" value={formatMoney(s.receivables as string)} hint="كل الفواتير غير المدفوعة" />
        <StatCard label="عمولات مستحقة (الفترة)" value={formatMoney(s.commissions_accrued as string)} />
        <StatCard label="عمولات مصروفة" value={formatMoney(s.commissions_paid as string)} />
        <StatCard label="عمولات غير مصروفة (الكل)" value={formatMoney(s.commissions_payable as string)} tone="warning" />
        <StatCard label="المصروفات" value={formatMoney(s.expenses as string)} />
        <StatCard label="صافي الربح" value={formatMoney(s.net_profit as string)} tone={Number(s.net_profit) >= 0 ? "success" : "danger"} hint="المحصّل − العمولات − المصروفات" />
      </section>
      <p className="mt-3 text-xs text-muted-foreground">صافي التدفق النقدي في الفترة: {formatMoney(s.net_cash_flow as string)} · سلامة السجل: {s.ledger_intact ? "سليم ✓" : "⚠ تم اكتشاف تلاعب — راجع السجل المالي"}</p>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Section title={`الإيرادات المحصلة شهرياً — ${f.to.slice(0, 4)}`}>
          <BarChart data={monthly.rows.map((r) => ({ label: String(r.month).slice(5), value: Number(r.revenue) }))} title="الإيرادات المحصلة شهرياً (د.ع)" />
        </Section>
        <Section title="التكاليف شهرياً (عمولات + مصروفات)">
          <BarChart data={monthly.rows.map((r) => ({ label: String(r.month).slice(5), value: Number(r.commissions) + Number(r.expenses) }))} title="التكاليف الشهرية: العمولات المستحقة والمصروفات (د.ع)" />
        </Section>
      </div>
      <Section title="حسب المنتج (الفترة المحددة)" className="mt-6">
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="border-b border-border text-xs text-muted-foreground">{byProduct.columns.map((c) => <th key={c.key} className="px-2 py-2 text-start font-semibold">{c.label}</th>)}</tr></thead>
          <tbody>{byProduct.rows.map((r, i) => <tr key={i} className="border-b border-border/60">{byProduct.columns.map((c) => <td key={c.key} className="whitespace-nowrap px-2 py-2">{c.type === "money" ? formatMoney(r[c.key] as string) : String(r[c.key] ?? "—")}</td>)}</tr>)}</tbody>
        </table></div>
      </Section>
    </>
  );
}
