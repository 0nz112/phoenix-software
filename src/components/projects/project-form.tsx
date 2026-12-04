"use client";

import { useState } from "react";
import { createProjectAction } from "@/app/actions/projects";
import { ActionForm } from "@/components/admin/action-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { PlanPicker } from "@/components/admin/plan-picker";
import { SubmitButton } from "@/components/auth/submit-button";
import { ACTIVITY_TYPES, GOVERNORATES } from "@/lib/site/constants";
import { CYCLE } from "@/lib/labels";

type Opt = { id: string; name: string };

export function ProjectForm({ products, plans, customers, promoters }: {
  products: Opt[]; plans: { id: string; product_id: string; name: string }[]; customers: { id: string; full_name: string; phone: string }[];
  promoters?: { id: string; full_name: string }[];
}) {
  const [existing, setExisting] = useState(false);
  return (
    <ActionForm action={createProjectAction} className="gap-6">
      <fieldset className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-card p-5 sm:grid-cols-2">
        <legend className="px-2 font-display font-bold">صاحب المشروع</legend>
        {customers.length ? (
          <div className="flex gap-2 sm:col-span-2" role="radiogroup">
            {[[false, "عميل جديد"], [true, "عميل موجود"]].map(([v, l]) => (
              <button key={String(v)} type="button" role="radio" aria-checked={existing === v} onClick={() => setExisting(v as boolean)}
                className={`rounded-full border px-4 py-1.5 text-sm ${existing === v ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>{l as string}</button>
            ))}
          </div>
        ) : null}
        {existing ? (
          <SelectField name="customer_id" label="العميل" required placeholder="اختر" options={customers.map((c) => ({ value: c.id, label: `${c.full_name} — ${c.phone}` }))} className="sm:col-span-2" />
        ) : (
          <>
            <TextField name="owner_name" label="اسم صاحب المشروع" required autoComplete="off" />
            <TextField name="phone" label="رقم الهاتف" required type="tel" dir="ltr" placeholder="07xx xxx xxxx" />
            <TextField name="whatsapp" label="واتساب" type="tel" dir="ltr" hint="إذا كان مختلفاً عن الهاتف" />
          </>
        )}
      </fieldset>
      <fieldset className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-card p-5 sm:grid-cols-2">
        <legend className="px-2 font-display font-bold">المشروع التجاري</legend>
        <TextField name="project_name" label="اسم المشروع" required />
        <SelectField name="activity_type" label="نوع النشاط" placeholder="اختر" options={ACTIVITY_TYPES.map((a) => ({ value: a, label: a }))} />
        <SelectField name="governorate" label="المحافظة" required placeholder="اختر" options={GOVERNORATES.map((g) => ({ value: g, label: g }))} />
        <TextField name="city" label="المنطقة" />
        <TextField name="address" label="العنوان" className="sm:col-span-2" />
      </fieldset>
      <fieldset className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-card p-5 sm:grid-cols-2">
        <legend className="px-2 font-display font-bold">النظام والاتفاق</legend>
        <PlanPicker products={products} plans={plans} />
        <SelectField name="status" label="المرحلة" options={{ lead_new: "Lead جديد", visited: "تمت الزيارة", interested: "مهتم", awaiting_agreement: "بانتظار الاتفاق", agreed: "تم الاتفاق" }} />
        <SelectField name="billing_cycle" label="دورة الاشتراك" options={CYCLE} />
        <TextField name="agreed_price" label="السعر المتفق عليه لكل دورة (د.ع)" inputMode="decimal" dir="ltr" hint="فارغ = سعر الباقة" />
        {promoters ? <SelectField name="promoter_id" label="المروج" placeholder="بدون (مبيعات مباشرة)" options={promoters.map((p) => ({ value: p.id, label: p.full_name }))} /> : <span />}
        <TextField name="start_date" label="تاريخ البداية المقترح" type="date" />
        <TextField name="end_date" label="تاريخ النهاية المقترح" type="date" />
        <TextAreaField name="notes" label="ملاحظات" rows={3} className="sm:col-span-2" />
      </fieldset>
      <div><SubmitButton variant="fire" size="lg">حفظ المشروع</SubmitButton></div>
    </ActionForm>
  );
}
