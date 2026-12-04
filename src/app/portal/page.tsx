import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DialogForm } from "@/components/admin/dialog-form";
import { TextAreaField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requestRenewalAction } from "@/app/actions/tickets";
import { CYCLE, SUB_STATUS } from "@/lib/labels";
import { cn, formatDate, formatMoney } from "@/lib/utils";

type S = { id: string; code: string; display_status: string; status: string; start_date: string; end_date: string; days_left: number; price: string; billing_cycle: string; product: string; business: string; plan: string | null; open_request: boolean; open_invoice: string | null };

export default async function PortalHome() {
  const user = await requireRole(["customer"]);
  const subs = await db.asUser(user.id, (q) => q.query<S>(`
      select s.id, s.code, s.display_status, s.status, s.start_date, s.end_date, s.days_left, s.price, s.billing_cycle, p.name as product, b.name as business, pl.name as plan,
             exists(select 1 from support_tickets t where t.subscription_id = s.id and t.type = 'renewal_request' and t.status in ('open','in_progress','waiting_customer')) as open_request,
             (select i.amount from invoices i where i.subscription_id = s.id and i.status = 'issued' order by i.issued_at desc limit 1) as open_invoice
        from subscriptions_overview s join products p on p.id = s.product_id join businesses b on b.id = s.business_id left join product_plans pl on pl.id = s.plan_id
       order by s.end_date`));
  return (
    <>
      <PageHeader title={`أهلاً، ${user.full_name}`} description="اشتراكاتك وحالتها وتواريخ التجديد."
        actions={<Button asChild variant="outline" size="sm"><Link href="/portal/tickets/new">طلب دعم فني</Link></Button>} />
      {subs.length === 0 ? (
        <EmptyState title="لا توجد اشتراكات بعد" description="عند تفعيل نظامك سيظهر هنا مع تاريخ التجديد." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subs.map((s) => {
            const total = Math.max(1, (new Date(s.end_date).getTime() - new Date(s.start_date).getTime()) / 864e5);
            const pct = s.status === "pending" ? 0 : Math.min(100, Math.max(0, (s.days_left / total) * 100));
            return (
              <article key={s.id} className="rounded-[var(--radius-xl)] border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div><h2 className="font-display text-lg font-bold">{s.product}</h2><p className="text-sm text-muted-foreground">{s.business} · {s.plan ?? "باقة مخصصة"}</p></div>
                  <StatusBadge map={SUB_STATUS} value={s.display_status} />
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-muted-foreground">ينتهي في</p><p className="font-semibold">{formatDate(s.end_date)}</p></div>
                  <div><p className="text-muted-foreground">متبقٍ</p><p className={cn("font-semibold", s.days_left < 0 ? "text-destructive" : s.days_left <= 7 ? "text-warning" : "")}>{s.status === "pending" ? "—" : s.days_left < 0 ? `منتهٍ منذ ${-s.days_left} يوم` : `${s.days_left} يوم`}</p></div>
                  <div><p className="text-muted-foreground">القيمة</p><p className="font-semibold">{formatMoney(s.price)} <span className="text-xs font-normal text-muted-foreground">/ {CYCLE[s.billing_cycle]}</span></p></div>
                </div>
                {s.status !== "pending" ? (
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="المدة المتبقية">
                    <div className={cn("h-full rounded-full", pct < 20 ? "bg-warning" : "bg-fire")} style={{ width: `${pct}%` }} />
                  </div>
                ) : null}
                {s.open_invoice ? <p className="mt-3 text-sm text-warning">لديك فاتورة مستحقة بقيمة {formatMoney(s.open_invoice)} — <Link href="/portal/invoices" className="underline">عرض الفواتير</Link></p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {s.open_request ? <span className="text-sm text-success">✓ تم إرسال طلب التجديد — فريقنا سيتواصل معك</span> : ["active", "expired", "suspended"].includes(s.status) ? (
                    <DialogForm trigger="طلب تجديد" triggerProps={{ variant: s.display_status === "active" ? "outline" : "fire" }} title={`تجديد ${s.product}`} description="سيصل طلبك لفريق Phoenix وسيتواصل معك لتأكيد التجديد وطريقة الدفع." action={requestRenewalAction} submitLabel="إرسال الطلب">
                      <input type="hidden" name="sub_id" value={s.id} />
                      <TextAreaField name="note" label="ملاحظة (اختياري)" rows={2} placeholder="مثال: أرغب بالتجديد لمدة سنة" className="sm:col-span-2" />
                    </DialogForm>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
