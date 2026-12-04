import Link from "next/link";
import { db } from "@/lib/db";
import { getPermissions, requirePermission } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { TextAreaField } from "@/components/admin/fields";
import { PaymentFields } from "@/components/admin/payment-fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { COMMISSION_KIND, METHOD } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney, nowLocalInput } from "@/lib/utils";
import { FinanceNav } from "../finance-nav";
import { approveCommissionsAction, recordPayoutAction } from "../actions";

type C = { id: string; promoter_id: string; promoter: string; kind: string; amount: string; earned_on: string; approvable_on: string; business: string | null; sub_id: string | null; due: boolean };

export default async function CommissionsPage() {
  const me = await requirePermission("finance.view");
  const perms = await getPermissions(me.id);
  const { pending, approved, payouts } = await db.asUser(me.id, async (q) => {
    const sel = `select ct.id, ct.promoter_id, u.full_name as promoter, ct.kind, ct.amount, ct.earned_on, ct.approvable_on, b.name as business, s.id as sub_id, ct.approvable_on <= current_date as due
                   from commission_transactions ct join users u on u.id = ct.promoter_id left join subscriptions s on s.id = ct.subscription_id left join businesses b on b.id = s.business_id`;
    return {
      pending: await q.query<C>(`${sel} where ct.status = 'pending' order by ct.approvable_on, u.full_name`),
      approved: await q.query<C>(`${sel} where ct.status = 'approved' and ct.payout_id is null order by u.full_name, ct.earned_on`),
      payouts: await q.query<{ id: string; number: string; promoter: string; amount: string; method: string; reference: string | null; paid_at: Date; items: number }>(
        `select po.id, po.number, u.full_name as promoter, po.amount, po.method, po.reference, po.paid_at, (select count(*)::int from commission_transactions ct where ct.payout_id = po.id) as items
           from promoter_payouts po join users u on u.id = po.promoter_id order by po.paid_at desc limit 30`),
    };
  });
  const groups = Map.groupBy(approved, (c) => c.promoter_id);
  const sumOf = (l: C[]) => l.reduce((a, c) => a + Number(c.amount), 0);
  const now = nowLocalInput();
  return (
    <>
      <PageHeader title="العمولات والصرف" description="العمولة تُنشأ تلقائياً مع كل دفعة. الاعتماد ثم الصرف يتمان هنا ويُسجلان في السجل المالي." />
      <FinanceNav active="/admin/finance/commissions" />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="بانتظار الاعتماد" value={formatMoney(sumOf(pending))} tone="warning" hint={`${pending.length} عمولة`} />
        <StatCard label="معتمدة بانتظار الصرف" value={formatMoney(sumOf(approved))} tone="fire" hint={`${groups.size} مروج`} />
        <StatCard label="آخر عمليات الصرف" value={String(payouts.length)} />
      </section>
      <Section title="بانتظار الاعتماد">
        {pending.length === 0 ? <EmptyState title="لا توجد عمولات معلّقة" /> : (
          <ActionForm action={approveCommissionsAction}>
            <Table>
              <THead><TR><TH className="w-8"><span className="sr-only">اختيار</span></TH><TH>المروج</TH><TH>المشروع</TH><TH>النوع</TH><TH>المبلغ</TH><TH>المكتسبة في</TH><TH>قابلة للاعتماد</TH></TR></THead>
              <TBody>{pending.map((c) => (
                <TR key={c.id}>
                  <TD><input type="checkbox" name="ids" value={c.id} defaultChecked={c.due} disabled={!c.due} aria-label={`اختيار عمولة ${c.promoter}`} className="size-4 accent-[var(--primary)]" /></TD>
                  <TD className="text-sm font-semibold">{c.promoter}</TD>
                  <TD className="text-sm">{c.sub_id ? <Link className="hover:text-primary" href={`/admin/subscriptions/${c.sub_id}`}>{c.business}</Link> : "—"}</TD>
                  <TD className="text-sm">{COMMISSION_KIND[c.kind]}</TD>
                  <TD className="whitespace-nowrap font-semibold">{formatMoney(c.amount)}</TD>
                  <TD className="text-xs">{formatDate(c.earned_on)}</TD>
                  <TD className={`text-xs ${c.due ? "text-success" : "text-muted-foreground"}`}>{c.due ? "الآن" : formatDate(c.approvable_on)}</TD>
                </TR>
              ))}</TBody>
            </Table>
            {perms.has("commissions.approve") ? <div><SubmitButton variant="fire">اعتماد المحدد</SubmitButton></div> : null}
          </ActionForm>
        )}
      </Section>
      <Section title="معتمدة — جاهزة للصرف" className="mt-6">
        {groups.size === 0 ? <EmptyState title="لا توجد مستحقات معتمدة للصرف" /> : (
          <ul className="grid gap-3 md:grid-cols-2">
            {[...groups.entries()].map(([pid, list]) => (
              <li key={pid} className="rounded-[var(--radius-lg)] border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <div><Link href={`/admin/promoters/${pid}`} className="font-semibold hover:text-primary">{list[0].promoter}</Link><p className="text-xs text-muted-foreground">{list.length} عمولة</p></div>
                  <p className="font-display text-xl font-bold">{formatMoney(sumOf(list))}</p>
                </div>
                {perms.has("payouts.record") ? (
                  <div className="mt-3">
                    <DialogForm trigger="تسجيل الصرف" triggerProps={{ variant: "fire" }} title={`صرف مستحقات ${list[0].promoter}`} description={`المبلغ: ${formatMoney(sumOf(list))} — ${list.length} عمولة معتمدة.`} action={recordPayoutAction} submitLabel="تأكيد الصرف">
                      <input type="hidden" name="promoter_id" value={pid} />
                      {list.map((c) => <input key={c.id} type="hidden" name="ids" value={c.id} />)}
                      <PaymentFields now={now} />
                      <TextAreaField name="notes" label="ملاحظات" rows={2} className="sm:col-span-2" />
                    </DialogForm>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="آخر عمليات الصرف" className="mt-6">
        {payouts.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد عمليات صرف بعد.</p> : (
          <Table><THead><TR><TH>الرقم</TH><TH>المروج</TH><TH>المبلغ</TH><TH>الطريقة</TH><TH>التاريخ</TH></TR></THead><TBody>
            {payouts.map((p) => <TR key={p.id}><TD className="text-sm">{p.number}<span className="block text-xs text-muted-foreground">{p.items} عمولة</span></TD><TD className="text-sm">{p.promoter}</TD><TD className="whitespace-nowrap font-semibold">{formatMoney(p.amount)}</TD><TD className="text-sm">{METHOD[p.method]}{p.reference ? <span className="block text-xs text-muted-foreground">{p.reference}</span> : null}</TD><TD className="text-xs">{formatDateTime(p.paid_at)}</TD></TR>)}
          </TBody></Table>
        )}
      </Section>
    </>
  );
}
