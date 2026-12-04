import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ActionForm } from "@/components/admin/action-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { createTicketAction } from "@/app/actions/tickets";

export default async function NewTicket() {
  const me = await requireRole(["customer"]);
  const subs = await db.asUser(me.id, (q) => q.query<{ id: string; label: string }>(
    "select s.id, p.name || ' — ' || b.name as label from subscriptions s join products p on p.id = s.product_id join businesses b on b.id = s.business_id order by s.end_date desc"));
  return (
    <>
      <PageHeader title="طلب دعم جديد" description="صف المشكلة أو التعديل المطلوب بوضوح وسيرد عليك فريقنا." />
      <div className="max-w-2xl rounded-[var(--radius-xl)] border border-border bg-card p-6">
        <ActionForm action={createTicketAction} className="sm:grid-cols-2">
          <SelectField name="type" label="نوع الطلب" required options={{ support: "دعم فني / مشكلة", change_request: "طلب تعديل أو إضافة", billing: "الفواتير والدفع", other: "أخرى" }} />
          <SelectField name="priority" label="الأهمية" options={{ normal: "عادية", high: "عالية", urgent: "عاجلة — النظام متوقف", low: "منخفضة" }} />
          {subs.length ? <SelectField name="subscription_id" label="النظام المعني" placeholder="عام" options={subs.map((s) => ({ value: s.id, label: s.label }))} className="sm:col-span-2" /> : null}
          <TextField name="subject" label="العنوان" required className="sm:col-span-2" />
          <TextAreaField name="description" label="التفاصيل" required rows={6} className="sm:col-span-2" />
          <div><SubmitButton variant="fire">إرسال الطلب</SubmitButton></div>
        </ActionForm>
      </div>
    </>
  );
}
