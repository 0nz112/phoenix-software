import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { monthlyEarnings } from "@/lib/earnings";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { StatusBadge } from "@/components/admin/status-badge";
import { BarChart } from "@/components/charts/bar-chart";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { COMMISSION_KIND, COMMISSION_STATUS, METHOD } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

type Sp = { from?: string; to?: string; status?: string; kind?: string };
const isDate = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export default async function EarningsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const sp = await searchParams;
  const me = await requireRole(["sales_rep", "sales_manager"]);
  const from = isDate(sp.from), to = isDate(sp.to);
  const { rows, totals, payouts, chart, summary } = await db.asUser(me.id, async (q) => {
    const where = `ct.promoter_id = $1 and ($2::date is null or ct.earned_on >= $2) and ($3::date is null or ct.earned_on <= $3)
                   and ($4::text is null or ct.status::text = $4) and ($5::text is null or ct.kind::text = $5)`;
    const args = [me.id, from, to, sp.status || null, sp.kind || null];
    return {
      rows: await q.query<{ id: string; kind: string; amount: string; base_amount: string; rate_type: string | null; rate_value: string | null; status: string; earned_on: string; approvable_on: string; business: string | null; sub_code: string | null }>(
        `select ct.id, ct.kind, ct.amount, ct.base_amount, ct.rate_type, ct.rate_value, ct.status, ct.earned_on, ct.approvable_on, b.name as business, s.code as sub_code
           from commission_transactions ct left join subscriptions s on s.id = ct.subscription_id left join businesses b on b.id = s.business_id
          where ${where} order by ct.earned_on desc, ct.created_at desc limit 300`, args),
      totals: (await q.one<{ total: string; pending: string; approved: string; paid: string }>(
        `select coalesce(sum(amount) filter (where status <> 'cancelled'), 0) as total, coalesce(sum(amount) filter (where status = 'pending'), 0) as pending,
                coalesce(sum(amount) filter (where status = 'approved'), 0) as approved, coalesce(sum(amount) filter (where status = 'paid'), 0) as paid
           from commission_transactions ct where ${where}`, args))!,
      payouts: await q.query<{ id: string; number: string; amount: string; method: string; paid_at: Date; reference: string | null }>(
        "select id, number, amount, method, paid_at, reference from promoter_payouts where promoter_id = $1 order by paid_at desc limit 50", [me.id]),
      chart: await monthlyEarnings(q, me.id),
      summary: (await q.one<{ s: Record<string, string> }>("select app.promoter_summary($1) as s", [me.id]))!.s,
    };
  });
  return (
    <>
      <PageHeader title="مستحقاتي" description="كل عمولة مرتبطة بدفعة فعلية مسجلة. تُعتمد بعد مراجعة الإدارة ثم تُصرف." />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="fire" label="أرباح هذا الشهر" value={formatMoney(summary.earnings_month)} />
        <StatCard label="بانتظار الاعتماد" value={formatMoney(summary.commission_pending)} tone="warning" />
        <StatCard label="معتمدة — بانتظار الصرف" value={formatMoney(summary.commission_approved)} />
        <StatCard label="تم صرفها" value={formatMoney(summary.commission_paid)} tone="success" />
      </section>
      <Section title="أرباحي خلال آخر 12 شهراً" className="mt-6"><BarChart data={chart} title="الأرباح الشهرية من العمولات (د.ع)" /></Section>
      <Section title="سجل العمولات" className="mt-6">
        <form className="mb-4 flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs">من<Input type="date" name="from" defaultValue={from ?? ""} className="w-auto" /></label>
          <label className="grid gap-1 text-xs">إلى<Input type="date" name="to" defaultValue={to ?? ""} className="w-auto" /></label>
          <Select name="status" defaultValue={sp.status ?? ""} className="w-auto" aria-label="الحالة">
            <option value="">كل الحالات</option>{Object.entries(COMMISSION_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Select name="kind" defaultValue={sp.kind ?? ""} className="w-auto" aria-label="النوع">
            <option value="">كل الأنواع</option>{Object.entries(COMMISSION_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Button variant="secondary">تطبيق</Button>
        </form>
        <p className="mb-3 text-sm text-muted-foreground">مجموع النتائج: <span className="font-semibold text-foreground">{formatMoney(totals.total)}</span> · معلّقة {formatMoney(totals.pending)} · معتمدة {formatMoney(totals.approved)} · مصروفة {formatMoney(totals.paid)}</p>
        {rows.length === 0 ? <EmptyState title="لا توجد عمولات في هذه الفترة" description="تُحتسب العمولة تلقائياً عند تسجيل دفعة اشتراك لعميلك." /> : (
          <Table>
            <THead><TR><TH>العميل</TH><TH>النوع</TH><TH>الأساس</TH><TH>العمولة</TH><TH>التاريخ</TH><TH>الحالة</TH></TR></THead>
            <TBody>{rows.map((r) => (
              <TR key={r.id}>
                <TD className="text-sm">{r.business ?? "—"}<span className="block text-xs text-muted-foreground">{r.sub_code}</span></TD>
                <TD className="text-sm">{COMMISSION_KIND[r.kind]}</TD>
                <TD className="whitespace-nowrap text-xs text-muted-foreground">{formatMoney(r.base_amount)}{r.rate_type ? ` × ${r.rate_type === "percent" ? `${Number(r.rate_value)}%` : "ثابت"}` : ""}</TD>
                <TD className={`whitespace-nowrap font-semibold ${Number(r.amount) < 0 ? "text-destructive" : ""}`}>{formatMoney(r.amount)}</TD>
                <TD className="whitespace-nowrap text-xs">{formatDate(r.earned_on)}{r.status === "pending" && r.approvable_on > r.earned_on ? <span className="block text-muted-foreground">قابلة للاعتماد {formatDate(r.approvable_on)}</span> : null}</TD>
                <TD><StatusBadge map={COMMISSION_STATUS} value={r.status} /></TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </Section>
      <Section title="الدفعات المستلمة" className="mt-6">
        {payouts.length === 0 ? <p className="text-sm text-muted-foreground">لم تُصرف دفعات بعد.</p> : (
          <Table><THead><TR><TH>رقم الصرف</TH><TH>المبلغ</TH><TH>الطريقة</TH><TH>التاريخ</TH></TR></THead><TBody>
            {payouts.map((p) => <TR key={p.id}><TD className="text-sm">{p.number}</TD><TD className="whitespace-nowrap font-semibold">{formatMoney(p.amount)}</TD><TD className="text-sm">{METHOD[p.method]}{p.reference ? <span className="block text-xs text-muted-foreground">{p.reference}</span> : null}</TD><TD className="text-xs">{formatDateTime(p.paid_at)}</TD></TR>)}
          </TBody></Table>
        )}
      </Section>
    </>
  );
}
