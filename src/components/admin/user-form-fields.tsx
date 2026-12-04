"use client";

import { useState } from "react";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { GOVERNORATES } from "@/lib/site/constants";
import { SelectField, TextField } from "./fields";

export type UserDefaults = {
  full_name?: string; email?: string | null; username?: string | null; phone?: string | null; whatsapp?: string | null; role?: Role; manager_id?: string | null;
};

export function UserFormFields({ defaults = {}, managers, allowedRoles, create }: { defaults?: UserDefaults; managers: { id: string; full_name: string }[]; allowedRoles: Role[]; create?: boolean }) {
  const [role, setRole] = useState<Role>(defaults.role ?? allowedRoles[0]);
  const sales = role === "sales_rep" || role === "sales_manager";
  return (
    <>
      <TextField name="full_name" label="الاسم الكامل" required defaultValue={defaults.full_name} />
      <SelectField name="role" label="الدور" required value={role} onChange={(e) => setRole(e.target.value as Role)}
        options={allowedRoles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
      <TextField name="email" label="البريد الإلكتروني" type="email" dir="ltr" defaultValue={defaults.email ?? ""} hint="البريد أو اسم المستخدم مطلوب للدخول" />
      <TextField name="username" label="اسم المستخدم" dir="ltr" defaultValue={defaults.username ?? ""} />
      <TextField name="phone" label="الهاتف" type="tel" dir="ltr" defaultValue={defaults.phone ?? ""} />
      <TextField name="whatsapp" label="واتساب" type="tel" dir="ltr" defaultValue={defaults.whatsapp ?? ""} />
      {sales ? (
        <SelectField name="manager_id" label="مدير الفريق" placeholder="بدون" defaultValue={defaults.manager_id ?? ""}
          options={managers.map((m) => ({ value: m.id, label: m.full_name }))} />
      ) : null}
      {create && sales ? (
        <>
          <SelectField name="governorate" label="المحافظة" placeholder="—" options={GOVERNORATES.map((g) => ({ value: g, label: g }))} />
          <TextField name="city" label="المنطقة" />
          <TextField name="hire_date" label="تاريخ المباشرة" type="date" />
          <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-border p-3 sm:col-span-2 sm:grid-cols-2">
            <legend className="px-1 text-sm font-semibold">عقد العمولة (يمكن تعديله لاحقاً كنسخة جديدة)</legend>
            <SelectField name="first_sale_type" label="نوع عمولة البيع الأول" options={{ percent: "نسبة مئوية %", fixed: "مبلغ ثابت (د.ع)" }} />
            <TextField name="first_sale_value" label="قيمة عمولة البيع الأول" inputMode="decimal" dir="ltr" required />
            <TextField name="renewal_percent" label="نسبة عمولة التجديد %" inputMode="decimal" dir="ltr" defaultValue="0" />
            <TextField name="renewal_eligible_months" label="مدة استحقاق التجديد (أشهر)" inputMode="numeric" dir="ltr" hint="فارغ = طوال مدة الاشتراك" />
            <TextField name="hold_days" label="أيام التعليق قبل الاعتماد" inputMode="numeric" dir="ltr" defaultValue="0" />
          </fieldset>
        </>
      ) : null}
      {create ? (
        <TextField name="password" label="كلمة المرور الأولية" type="text" dir="ltr" autoComplete="new-password" hint="اتركها فارغة لتوليد كلمة مرور مؤقتة قوية" className="sm:col-span-2" />
      ) : null}
    </>
  );
}
