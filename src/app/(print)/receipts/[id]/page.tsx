import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { PhoenixLogo } from "@/components/brand/logo";
import { PrintButton } from "@/components/print-button";
import { METHOD, PAYMENT_KIND, CYCLE } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export const metadata = { title: "إيصال دفع" };

type R = { receipt_number: string; kind: string; amount: string; currency: string; method: string; paid_at: Date; reference: string | null; notes: string | null; reversal_of: string | null;
  customer: string; phone: string; business: string | null; product: string | null; sub_code: string | null; billing_cycle: string | null; period_start: string | null; period_end: string | null;
  invoice: string | null; recorder: string | null; reversed: boolean };

/** Printable receipt. RLS decides who can open it: finance staff, the paying customer, or the promoter of that subscription. */
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireUser();
  const data = await db.asUser(me.id, async (q) => ({
    r: await q.one<R>(
      `select p.receipt_number, p.kind, p.amount, p.currency, p.method, p.paid_at, p.reference, p.notes, p.reversal_of, c.full_name as customer, c.phone,
              b.name as business, pd.name as product, s.code as sub_code, s.billing_cycle, i.period_start, i.period_end, i.number as invoice, u.full_name as recorder,
              exists(select 1 from payments x where x.reversal_of = p.id) as reversed
         from payments p join customers c on c.id = p.customer_id left join subscriptions s on s.id = p.subscription_id left join businesses b on b.id = s.business_id
         left join products pd on pd.id = s.product_id left join invoices i on i.id = p.invoice_id left join users u on u.id = p.recorded_by where p.id = $1`, [id]),
    company: (await q.one<{ company_name: string; legal_name: string | null; contact: Record<string, string> }>("select company_name, legal_name, contact from company_settings where id = 1"))!,
  }));
  if (!data.r) notFound();
  const { r, company } = data;
  const rows: [string, string][] = [
    ["استلمنا من", r.customer], ["الهاتف", r.phone], ...(r.business ? [["المشروع", r.business] as [string, string]] : []),
    ...(r.product ? [["الخدمة", `${r.product}${r.billing_cycle ? ` — ${CYCLE[r.billing_cycle]}` : ""}`] as [string, string]] : []),
    ...(r.period_start ? [["الفترة", `${formatDate(r.period_start)} — ${formatDate(r.period_end)}`] as [string, string]] : []),
    ["نوع الدفعة", PAYMENT_KIND[r.kind]], ["طريقة الدفع", METHOD[r.method]], ...(r.reference ? [["المرجع", r.reference] as [string, string]] : []),
    ...(r.invoice ? [["الفاتورة", r.invoice] as [string, string]] : []), ...(r.sub_code ? [["رقم الاشتراك", r.sub_code] as [string, string]] : []),
    ["التاريخ", formatDateTime(r.paid_at)], ...(r.recorder ? [["المستلم", r.recorder] as [string, string]] : []),
  ];
  return (
    <main className="mx-auto max-w-xl p-6 print:max-w-none print:p-0">
      <div className="mb-4 flex justify-end print:hidden"><PrintButton /></div>
      <article className="relative overflow-hidden rounded-2xl border border-neutral-200 p-8 print:rounded-none print:border-0">
        {r.reversed || r.reversal_of ? <p className="absolute top-6 left-6 -rotate-12 rounded border-2 border-red-600 px-3 py-1 text-lg font-bold text-red-600">{r.reversal_of ? "قيد عكسي" : "معكوس"}</p> : null}
        <header className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold">إيصال دفع</h1>
            <p dir="ltr" className="mt-1 text-right font-mono text-sm text-neutral-600">{r.receipt_number}</p>
          </div>
          <div className="text-left">
            <PhoenixLogo />
            <p className="mt-1 text-xs text-neutral-500">{company.legal_name ?? company.company_name}</p>
            {company.contact?.phone ? <p dir="ltr" className="text-xs text-neutral-500">{company.contact.phone}</p> : null}
          </div>
        </header>
        <div className="my-6 rounded-xl bg-[#fff4ec] p-5 text-center">
          <p className="text-sm text-neutral-600">المبلغ</p>
          <p className="mt-1 font-display text-4xl font-extrabold text-[#c2410c]">{formatMoney(r.amount, r.currency)}</p>
        </div>
        <dl className="grid gap-2.5 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-dashed border-neutral-200 pb-2"><dt className="text-neutral-500">{k}</dt><dd className="font-medium">{v}</dd></div>)}
        </dl>
        {r.notes ? <p className="mt-4 text-sm text-neutral-600">ملاحظات: {r.notes}</p> : null}
        <footer className="mt-8 text-center text-xs text-neutral-500">شكراً لثقتكم بـ {company.company_name}. هذا الإيصال صادر إلكترونياً من سجل مالي غير قابل للتعديل.</footer>
      </article>
    </main>
  );
}
