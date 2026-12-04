import Link from "next/link";
import { notFound } from "next/navigation";
import { Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { getPermissions, requirePermission } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { DialogForm } from "@/components/admin/dialog-form";
import { ActionButton } from "@/components/admin/action-button";
import { TextAreaField, TextField } from "@/components/admin/fields";
import { PaymentFields } from "@/components/admin/payment-fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { createRenewalInvoiceAction, recordPaymentAction, renewAndPayAction, reversePaymentAction, setSubscriptionStatusAction, voidInvoiceAction } from "@/app/actions/billing";
import { COMMISSION_KIND, COMMISSION_STATUS, CYCLE, INVOICE_KIND, INVOICE_STATUS, METHOD, PAYMENT_KIND, SUB_STATUS } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney, nowLocalInput } from "@/lib/utils";

type S = { id: string; code: string; status: string; display_status: string; days_left: number; price: string; setup_fee: string; currency: string; billing_cycle: string; period_months: number;
  start_date: string; end_date: string; activated_at: Date | null; last_payment_at: Date | null; cancel_reason: string | null; project_id: string; customer_id: string;
  business: string; owner: string; phone: string; whatsapp: string | null; product: string; plan: string | null; promoter: string | null };

export default async function SubscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("subscriptions.manage");
  const perms = await getPermissions(me.id);
  const data = await db.asUser(me.id, async (q) => {
    const s = await q.one<S>(
      `select s.*, b.name as business, c.full_name as owner, c.phone, c.whatsapp, p.name as product, pl.name as plan, u.full_name as promoter
         from subscriptions_overview s join businesses b on b.id = s.business_id join customers c on c.id = s.customer_id join products p on p.id = s.product_id
         left join product_plans pl on pl.id = s.plan_id left join users u on u.id = s.promoter_id where s.id = $1`, [id]);
    if (!s) return null;
    return {
      s,
      invoices: await q.query<{ id: string; number: string; kind: string; amount: string; status: string; period_start: string | null; period_end: string | null; due_date: string; void_reason: string | null }>(
        "select id, number, kind, amount, status, period_start, period_end, due_date, void_reason from invoices where subscription_id = $1 order by issued_at desc", [id]),
      payments: await q.query<{ id: string; receipt_number: string; kind: string; amount: string; method: string; paid_at: Date; reversed: boolean; reversal_of: string | null }>(
        "select p.id, p.receipt_number, p.kind, p.amount, p.method, p.paid_at, exists(select 1 from payments r where r.reversal_of = p.id) as reversed, p.reversal_of from payments p where p.subscription_id = $1 order by p.paid_at desc", [id]),
      commissions: await q.query<{ id: string; kind: string; amount: string; status: string; earned_on: string }>(
        "select id, kind, amount, status, earned_on from commission_transactions where subscription_id = $1 order by created_at desc", [id]),
    };
  });
  if (!data) notFound();
  const { s, invoices, payments, commissions } = data;
  const now = nowLocalInput();
  const openRenewal = invoices.some((i) => i.kind === "renewal" && i.status === "issued");
  const canRenew = ["active", "suspended", "expired"].includes(s.status);
  const reminder = `مرحباً ${s.owner}، نذكّرك بأن اشتراك ${s.product} لمشروع ${s.business} ينتهي بتاريخ ${formatDate(s.end_date)}. للتجديد تواصل معنا. — فريق PHOENIX`;

  return (
    <>
      <PageHeader title={s.business} description={`${s.code} · ${s.product}${s.plan ? ` — ${s.plan}` : ""}`}
        actions={<>
          <WaButton phone={s.whatsapp ?? s.phone} text={reminder} label="تذكير واتساب" />
          <Button asChild size="sm" variant="outline"><Link href={`/admin/projects/${s.project_id}`}>المشروع</Link></Button>
          {canRenew && perms.has("payments.record") && !openRenewal ? (
            <DialogForm trigger="تجديد ودفع" triggerProps={{ variant: "fire" }} title="تجديد الاشتراك" description={`سعر الدورة ${formatMoney(s.price)} / ${CYCLE[s.billing_cycle]}. يبدأ التجديد من نهاية الاشتراك الحالي (أو من اليوم إذا تجاوز التأخير فترة السماح).`} action={renewAndPayAction} submitLabel="تجديد وتسجيل الدفعة">
              <input type="hidden" name="sub_id" value={s.id} />
              <TextField name="periods" label="عدد الدورات" inputMode="numeric" dir="ltr" defaultValue="1" className="sm:col-span-2" />
              <PaymentFields now={now} />
            </DialogForm>
          ) : null}
          {canRenew && !openRenewal ? (
            <DialogForm trigger="إصدار فاتورة تجديد" title="فاتورة تجديد" description="تُصدر فاتورة دون دفع — مفيدة عند انتظار حوالة العميل." action={createRenewalInvoiceAction} submitLabel="إصدار">
              <input type="hidden" name="sub_id" value={s.id} />
              <TextField name="periods" label="عدد الدورات" inputMode="numeric" dir="ltr" defaultValue="1" />
              <TextField name="price" label="المبلغ الإجمالي (د.ع)" inputMode="decimal" dir="ltr" hint="فارغ = سعر الدورة × العدد" />
            </DialogForm>
          ) : null}
          {s.status === "active" ? <ActionButton action={setSubscriptionStatusAction} fields={{ sub_id: s.id, status: "suspended" }} confirm="سيتم إيقاف الاشتراك مؤقتاً.">إيقاف مؤقت</ActionButton> : null}
          {s.status === "suspended" ? <ActionButton action={setSubscriptionStatusAction} fields={{ sub_id: s.id, status: "active" }}>إعادة تفعيل</ActionButton> : null}
          {s.status !== "cancelled" ? (
            <DialogForm trigger="إلغاء الاشتراك" triggerProps={{ variant: "ghost", className: "text-destructive" }} title="إلغاء الاشتراك" description="تُلغى الفواتير غير المدفوعة. الدفعات والعمولات السابقة تبقى كما هي في السجل." action={setSubscriptionStatusAction} submitLabel="إلغاء الاشتراك" destructive>
              <input type="hidden" name="sub_id" value={s.id} /><input type="hidden" name="status" value="cancelled" />
              <TextAreaField name="reason" label="سبب الإلغاء" required rows={2} className="sm:col-span-2" />
            </DialogForm>
          ) : null}
        </>} />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="الحالة" value={SUB_STATUS[s.display_status]?.label ?? s.display_status} tone={s.display_status === "active" ? "success" : s.display_status === "expiring_soon" || s.display_status === "pending" ? "warning" : "danger"} />
        <StatCard label="ينتهي في" value={formatDate(s.end_date)} hint={s.status !== "pending" ? `${s.days_left} يوم متبقٍ` : undefined} />
        <StatCard label={`سعر الدورة (${CYCLE[s.billing_cycle]})`} value={formatMoney(s.price)} tone="fire" />
        <StatCard label="آخر دفعة" value={s.last_payment_at ? formatDate(s.last_payment_at) : "—"} />
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Section title="التفاصيل">
          <DetailList items={[
            ["العميل", <Link key="c" className="text-primary hover:underline" href={`/admin/customers/${s.customer_id}`}>{s.owner}</Link>],
            ["الهاتف", <span key="p" dir="ltr">{s.phone}</span>], ["المروج", s.promoter ?? "مبيعات مباشرة"],
            ["البداية", formatDate(s.start_date)], ["المدة", `${s.period_months} شهر لكل دورة`],
            ["رسوم التأسيس", formatMoney(s.setup_fee)], ["تاريخ التفعيل", formatDateTime(s.activated_at)],
            ...(s.cancel_reason ? [["سبب الإلغاء", s.cancel_reason] as [string, string]] : []),
          ]} />
        </Section>
        <Section title="الفواتير">
          {invoices.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد فواتير.</p> : (
            <Table><THead><TR><TH>الفاتورة</TH><TH>الفترة</TH><TH>المبلغ</TH><TH>الحالة</TH><TH /></TR></THead><TBody>
              {invoices.map((i) => (
                <TR key={i.id}>
                  <TD className="text-sm">{i.number}<span className="block text-xs text-muted-foreground">{INVOICE_KIND[i.kind]}</span></TD>
                  <TD className="whitespace-nowrap text-xs">{i.period_start ? `${formatDate(i.period_start)} ← ${formatDate(i.period_end)}` : `استحقاق ${formatDate(i.due_date)}`}</TD>
                  <TD className="whitespace-nowrap text-sm">{formatMoney(i.amount)}</TD>
                  <TD><StatusBadge map={INVOICE_STATUS} value={i.status} />{i.void_reason ? <span className="block text-xs text-muted-foreground">{i.void_reason}</span> : null}</TD>
                  <TD className="flex flex-wrap gap-1.5">
                    {i.status === "issued" && perms.has("payments.record") ? (
                      <>
                        <DialogForm trigger="تسجيل دفعة" triggerProps={{ variant: "fire" }} title={`تسجيل دفع ${i.number}`} description={`المبلغ: ${formatMoney(i.amount)}`} action={recordPaymentAction} submitLabel="تسجيل الدفعة">
                          <input type="hidden" name="invoice_id" value={i.id} /><input type="hidden" name="sub_id" value={s.id} />
                          <PaymentFields now={now} />
                          <TextAreaField name="notes" label="ملاحظات" rows={2} className="sm:col-span-2" />
                        </DialogForm>
                        {i.kind !== "initial" ? (
                          <DialogForm trigger="إلغاء" triggerProps={{ variant: "ghost" }} title="إلغاء الفاتورة" action={voidInvoiceAction} submitLabel="إلغاء الفاتورة" destructive>
                            <input type="hidden" name="invoice_id" value={i.id} /><input type="hidden" name="sub_id" value={s.id} />
                            <TextAreaField name="reason" label="السبب" required rows={2} className="sm:col-span-2" />
                          </DialogForm>
                        ) : null}
                      </>
                    ) : null}
                  </TD>
                </TR>
              ))}
            </TBody></Table>
          )}
        </Section>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title="الدفعات والإيصالات">
          {payments.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد دفعات بعد.</p> : (
            <Table><THead><TR><TH>الإيصال</TH><TH>المبلغ</TH><TH>الطريقة</TH><TH>التاريخ</TH><TH /></TR></THead><TBody>
              {payments.map((p) => (
                <TR key={p.id}>
                  <TD className="whitespace-nowrap text-sm">{p.receipt_number}<span className="block text-xs text-muted-foreground">{PAYMENT_KIND[p.kind]}{p.reversed ? " · معكوسة" : ""}</span></TD>
                  <TD className={`whitespace-nowrap text-sm ${Number(p.amount) < 0 ? "text-destructive" : ""}`}>{formatMoney(p.amount)}</TD>
                  <TD className="text-xs">{METHOD[p.method]}</TD>
                  <TD className="whitespace-nowrap text-xs">{formatDateTime(p.paid_at)}</TD>
                  <TD className="flex gap-1.5">
                    <Button asChild size="icon-sm" variant="ghost" aria-label="الإيصال"><Link href={`/receipts/${p.id}`} target="_blank"><Receipt /></Link></Button>
                    {!p.reversed && !p.reversal_of && perms.has("payments.reverse") ? (
                      <DialogForm trigger="عكس" triggerProps={{ variant: "ghost", className: "text-destructive" }} title="عكس الدفعة" description="تصحيح موثّق: تُسجل دفعة سالبة وتُعكس العمولة المرتبطة. لا يُحذف أي سجل." action={reversePaymentAction} submitLabel="عكس الدفعة" destructive>
                        <input type="hidden" name="payment_id" value={p.id} /><input type="hidden" name="sub_id" value={s.id} />
                        <TextAreaField name="reason" label="سبب العكس" required rows={2} className="sm:col-span-2" />
                      </DialogForm>
                    ) : null}
                  </TD>
                </TR>
              ))}
            </TBody></Table>
          )}
        </Section>
        <Section title="عمولات المروج على هذا الاشتراك">
          {commissions.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد عمولات.</p> : (
            <Table><THead><TR><TH>النوع</TH><TH>المبلغ</TH><TH>التاريخ</TH><TH>الحالة</TH></TR></THead><TBody>
              {commissions.map((c) => <TR key={c.id}><TD className="text-sm">{COMMISSION_KIND[c.kind]}</TD><TD className="whitespace-nowrap text-sm">{formatMoney(c.amount)}</TD><TD className="text-xs">{formatDate(c.earned_on)}</TD><TD><StatusBadge map={COMMISSION_STATUS} value={c.status} /></TD></TR>)}
            </TBody></Table>
          )}
        </Section>
      </div>
    </>
  );
}
