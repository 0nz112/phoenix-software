import Link from "next/link";
import { Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { INVOICE_KIND, INVOICE_STATUS, METHOD } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export default async function PortalInvoices() {
  const me = await requireRole(["customer"]);
  const { invoices, payments } = await db.asUser(me.id, async (q) => ({
    invoices: await q.query<{ id: string; number: string; kind: string; amount: string; status: string; due_date: string; period_start: string | null; period_end: string | null; business: string | null }>(
      `select i.id, i.number, i.kind, i.amount, i.status, i.due_date, i.period_start, i.period_end, b.name as business
         from invoices i left join subscriptions s on s.id = i.subscription_id left join businesses b on b.id = s.business_id where i.status <> 'void' order by i.issued_at desc`),
    payments: await q.query<{ id: string; receipt_number: string; amount: string; method: string; paid_at: Date }>(
      "select id, receipt_number, amount, method, paid_at from payments order by paid_at desc"),
  }));
  const due = invoices.filter((i) => i.status === "issued").reduce((a, i) => a + Number(i.amount), 0);
  return (
    <>
      <PageHeader title="الفواتير والإيصالات" description={due > 0 ? `المستحق عليك حالياً: ${formatMoney(due)}` : "لا توجد مبالغ مستحقة عليك حالياً."} />
      <Section title="الفواتير">
        {invoices.length === 0 ? <EmptyState title="لا توجد فواتير" /> : (
          <Table><THead><TR><TH>الفاتورة</TH><TH>المشروع</TH><TH>الفترة</TH><TH>المبلغ</TH><TH>الحالة</TH></TR></THead><TBody>
            {invoices.map((i) => (
              <TR key={i.id}>
                <TD className="whitespace-nowrap text-sm">{i.number}<span className="block text-xs text-muted-foreground">{INVOICE_KIND[i.kind]}</span></TD>
                <TD className="text-sm">{i.business ?? "—"}</TD>
                <TD className="whitespace-nowrap text-xs">{i.period_start ? `${formatDate(i.period_start)} — ${formatDate(i.period_end)}` : `استحقاق ${formatDate(i.due_date)}`}</TD>
                <TD className="whitespace-nowrap font-semibold">{formatMoney(i.amount)}</TD>
                <TD><StatusBadge map={INVOICE_STATUS} value={i.status} /></TD>
              </TR>
            ))}
          </TBody></Table>
        )}
      </Section>
      <Section title="إيصالات الدفع" className="mt-6">
        {payments.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد دفعات بعد.</p> : (
          <Table><THead><TR><TH>الإيصال</TH><TH>المبلغ</TH><TH>الطريقة</TH><TH>التاريخ</TH><TH /></TR></THead><TBody>
            {payments.map((p) => (
              <TR key={p.id}>
                <TD className="whitespace-nowrap text-sm">{p.receipt_number}</TD>
                <TD className="whitespace-nowrap font-semibold">{formatMoney(p.amount)}</TD>
                <TD className="text-sm">{METHOD[p.method]}</TD>
                <TD className="whitespace-nowrap text-xs">{formatDateTime(p.paid_at)}</TD>
                <TD><Button asChild size="sm" variant="ghost"><Link href={`/receipts/${p.id}`} target="_blank"><Receipt /> الإيصال</Link></Button></TD>
              </TR>
            ))}
          </TBody></Table>
        )}
      </Section>
    </>
  );
}
