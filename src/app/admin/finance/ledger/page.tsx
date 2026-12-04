import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { parseFilters } from "@/lib/reports";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime, formatMoney } from "@/lib/utils";
import { FinanceNav, RangeForm } from "../finance-nav";

const TYPE: Record<string, string> = {
  payment_received: "دفعة مستلمة", payment_reversed: "عكس دفعة", commission_accrued: "عمولة مستحقة", commission_reversed: "عكس عمولة",
  payout_made: "صرف مستحقات", expense_recorded: "مصروف", expense_reversed: "عكس مصروف", adjustment: "تسوية",
};

export default async function LedgerPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requirePermission("finance.view");
  const f = parseFilters(sp);
  const { rows, broken } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<{ seq: string; occurred_at: Date; entry_type: string; description: string | null; cash_effect: string; profit_effect: string; hash: string }>(
      `select seq::text, occurred_at, entry_type, description, cash_effect, profit_effect, hash from ledger_entries
        where (occurred_at at time zone 'Asia/Baghdad')::date between $1 and $2 order by seq desc limit 500`, [f.from, f.to]),
    broken: (await q.one<{ v: string | null }>("select app.ledger_verify()::text as v"))?.v ?? null,
  }));
  return (
    <>
      <PageHeader title="السجل المالي" description="سجل مالي متسلسل بتواقيع مترابطة (hash chain) — لا يمكن تعديله أو حذفه، وأي تلاعب يُكتشف تلقائياً."
        actions={broken ? <Badge variant="destructive">تحذير: خلل في السلسلة عند القيد {broken}</Badge> : <Badge variant="success">السلسلة سليمة ✓</Badge>} />
      <FinanceNav active="/admin/finance/ledger" />
      <RangeForm from={f.from} to={f.to} />
      {rows.length === 0 ? <EmptyState title="لا توجد قيود في هذه الفترة" /> : (
        <Table>
          <THead><TR><TH>#</TH><TH>الوقت</TH><TH>النوع</TH><TH>الوصف</TH><TH>الأثر النقدي</TH><TH>الأثر على الربح</TH><TH>التوقيع</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.seq}>
              <TD className="text-xs tabular">{r.seq}</TD>
              <TD className="whitespace-nowrap text-xs">{formatDateTime(r.occurred_at)}</TD>
              <TD className="text-sm">{TYPE[r.entry_type] ?? r.entry_type}</TD>
              <TD className="text-sm">{r.description}</TD>
              <TD className={`whitespace-nowrap text-sm ${Number(r.cash_effect) < 0 ? "text-destructive" : Number(r.cash_effect) > 0 ? "text-success" : ""}`}>{formatMoney(r.cash_effect)}</TD>
              <TD className={`whitespace-nowrap text-sm ${Number(r.profit_effect) < 0 ? "text-destructive" : Number(r.profit_effect) > 0 ? "text-success" : ""}`}>{formatMoney(r.profit_effect)}</TD>
              <TD dir="ltr" className="font-mono text-[10px] text-muted-foreground">{r.hash?.slice(0, 12)}…</TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
