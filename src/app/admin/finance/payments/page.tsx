import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { parseFilters } from "@/lib/reports";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { METHOD, PAYMENT_KIND } from "@/lib/labels";
import { formatDateTime, formatMoney } from "@/lib/utils";
import { FinanceNav, RangeForm } from "../finance-nav";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requirePermission("finance.view");
  const f = parseFilters(sp);
  const method = sp.method && sp.method in METHOD ? sp.method : null;
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; receipt_number: string; paid_at: Date; customer: string; business: string | null; kind: string; method: string; amount: string; subscription_id: string | null; recorder: string | null }>(
    `select pay.id, pay.receipt_number, pay.paid_at, c.full_name as customer, b.name as business, pay.kind, pay.method, pay.amount, pay.subscription_id, u.full_name as recorder
       from payments pay join customers c on c.id = pay.customer_id left join subscriptions s on s.id = pay.subscription_id left join businesses b on b.id = s.business_id left join users u on u.id = pay.recorded_by
      where (pay.paid_at at time zone 'Asia/Baghdad')::date between $1 and $2 and ($3::text is null or pay.method::text = $3) order by pay.paid_at desc limit 500`, [f.from, f.to, method]));
  const total = rows.reduce((a, r) => a + Number(r.amount), 0);
  return (
    <>
      <PageHeader title="الدفعات والإيصالات" description={`إجمالي الفترة: ${formatMoney(total)} (${rows.length} عملية)`} />
      <FinanceNav active="/admin/finance/payments" />
      <RangeForm from={f.from} to={f.to}>
        <select name="method" defaultValue={method ?? ""} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm" aria-label="طريقة الدفع">
          <option value="">كل الطرق</option>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </RangeForm>
      {rows.length === 0 ? <EmptyState title="لا توجد دفعات في هذه الفترة" /> : (
        <Table>
          <THead><TR><TH>الإيصال</TH><TH>التاريخ</TH><TH>العميل</TH><TH>النوع</TH><TH>الطريقة</TH><TH>المبلغ</TH><TH>سجّلها</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD className="whitespace-nowrap"><Link href={`/receipts/${r.id}`} target="_blank" className="font-semibold text-primary hover:underline">{r.receipt_number}</Link></TD>
              <TD className="whitespace-nowrap text-xs">{formatDateTime(r.paid_at)}</TD>
              <TD className="text-sm">{r.subscription_id ? <Link href={`/admin/subscriptions/${r.subscription_id}`} className="hover:text-primary">{r.business ?? r.customer}</Link> : r.customer}<span className="block text-xs text-muted-foreground">{r.customer}</span></TD>
              <TD className="text-sm">{PAYMENT_KIND[r.kind]}</TD>
              <TD className="text-sm">{METHOD[r.method]}</TD>
              <TD className={`whitespace-nowrap font-semibold ${Number(r.amount) < 0 ? "text-destructive" : ""}`}>{formatMoney(r.amount)}</TD>
              <TD className="text-xs text-muted-foreground">{r.recorder ?? "—"}</TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
