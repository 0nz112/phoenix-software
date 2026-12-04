"use client";

import { useActionState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Send } from "lucide-react";
import { submitLeadAction, type PublicFormState } from "@/app/(site)/actions";
import { FormMessage } from "@/components/auth/form-message";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ACTIVITY_TYPES, BUDGETS, GOVERNORATES } from "@/lib/site/constants";
import { Field, Honeypot } from "./field";

type Option = { id: string; name: string };

export function LeadForm({
  services, source = "custom_request", defaultService, productId, compact = false,
}: { services: Option[]; source?: "custom_request" | "service_page" | "website"; defaultService?: string; productId?: string; compact?: boolean }) {
  const [state, action] = useActionState<PublicFormState, FormData>(submitLeadAction, undefined);
  const fe = state?.fieldErrors ?? {};
  const inv = (k: string) => (fe[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : {});

  return (
    <AnimatePresence mode="wait">
      {state?.ok ? (
        <motion.div
          key="done"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4 rounded-[var(--radius-xl)] border border-success/30 bg-success/10 p-8 text-center"
          role="status"
        >
          <CheckCircle2 className="size-12 text-success" />
          <h3 className="font-display text-xl font-bold">استلمنا طلبك بنجاح</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            سيراجع فريق Phoenix تفاصيل مشروعك ويتواصل معك على رقم الهاتف الذي أدخلته لتحديد موعد مناقشة الاحتياجات.
          </p>
        </motion.div>
      ) : (
        <motion.form key="form" action={action} noValidate className="relative grid gap-4 sm:grid-cols-2" exit={{ opacity: 0 }}>
          <Honeypot />
          <input type="hidden" name="source" value={source} />
          {productId ? <input type="hidden" name="product_id" value={productId} /> : null}
          <Field id="full_name" label="الاسم" required error={fe.full_name}>
            <Input id="full_name" name="full_name" autoComplete="name" required {...inv("full_name")} />
          </Field>
          <Field id="business_name" label="اسم المشروع" required error={fe.business_name}>
            <Input id="business_name" name="business_name" required {...inv("business_name")} />
          </Field>
          <Field id="phone" label="رقم الهاتف" required error={fe.phone}>
            <Input id="phone" name="phone" type="tel" inputMode="tel" dir="ltr" placeholder="07xx xxx xxxx" autoComplete="tel" required className="text-right" {...inv("phone")} />
          </Field>
          <Field id="governorate" label="المحافظة" required error={fe.governorate}>
            <Select id="governorate" name="governorate" defaultValue="" required {...inv("governorate")}>
              <option value="" disabled>اختر المحافظة</option>
              {GOVERNORATES.map((g) => <option key={g}>{g}</option>)}
            </Select>
          </Field>
          {!compact ? (
            <Field id="city" label="المدينة / المنطقة" error={fe.city}>
              <Input id="city" name="city" />
            </Field>
          ) : null}
          <Field id="activity_type" label="نوع النشاط" required error={fe.activity_type}>
            <Select id="activity_type" name="activity_type" defaultValue="" required {...inv("activity_type")}>
              <option value="" disabled>اختر نوع النشاط</option>
              {ACTIVITY_TYPES.map((a) => <option key={a}>{a}</option>)}
            </Select>
          </Field>
          <Field id="requested_service" label="نوع النظام المطلوب" required error={fe.requested_service} >
            <Select id="requested_service" name="requested_service" defaultValue={defaultService ?? ""} required {...inv("requested_service")}>
              <option value="" disabled>اختر النظام</option>
              {services.map((s) => <option key={s.id}>{s.name}</option>)}
              <option>غير متأكد — أحتاج استشارة</option>
            </Select>
          </Field>
          {!compact ? (
            <Field id="budget" label="الميزانية التقريبية" error={fe.budget}>
              <Select id="budget" name="budget" defaultValue="">
                <option value="">اختر (اختياري)</option>
                {BUDGETS.map((b) => <option key={b}>{b}</option>)}
              </Select>
            </Field>
          ) : null}
          <Field id="description" label="وصف الاحتياجات" required error={fe.description} className="sm:col-span-2">
            <Textarea id="description" name="description" rows={compact ? 3 : 5} placeholder="مثال: عندي 3 فروع وأحتاج ربط المخزون والمبيعات وتقارير يومية…" required {...inv("description")} />
          </Field>
          <div className="grid gap-3 sm:col-span-2">
            <FormMessage error={state?.error} />
            <SubmitButton variant="fire" size="lg" className="w-full sm:w-auto sm:justify-self-start">
              <Send /> إرسال الطلب
            </SubmitButton>
            <p className="text-xs text-muted-foreground">نستخدم بياناتك فقط للتواصل معك بخصوص طلبك.</p>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
