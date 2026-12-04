"use client";

import { useActionState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Rocket } from "lucide-react";
import { submitApplicationAction, type PublicFormState } from "@/app/(site)/actions";
import { FormMessage } from "@/components/auth/form-message";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { GOVERNORATES } from "@/lib/site/constants";
import { Field, Honeypot } from "./field";

function YesNo({ name, legend, error }: { name: string; legend: string; error?: string }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend} <span className="text-primary">*</span></legend>
      <div className="grid grid-cols-2 gap-2">
        {[["yes", "نعم"], ["no", "لا"]].map(([v, l]) => (
          <label key={v} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-input bg-card text-sm transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/30">
            <input type="radio" name={name} value={v} required className="sr-only" /> {l}
          </label>
        ))}
      </div>
      {error ? <p className="text-xs text-destructive">{error === "Invalid option: expected one of \"yes\"|\"no\"" ? "اختر نعم أو لا" : error}</p> : null}
    </fieldset>
  );
}

export function JoinForm() {
  const [state, action] = useActionState<PublicFormState, FormData>(submitApplicationAction, undefined);
  const fe = state?.fieldErrors ?? {};
  const inv = (k: string) => (fe[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : {});

  return (
    <AnimatePresence mode="wait">
      {state?.ok ? (
        <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} role="status"
          className="flex flex-col items-center gap-4 rounded-[var(--radius-xl)] border border-success/30 bg-success/10 p-8 text-center">
          <CheckCircle2 className="size-12 text-success" />
          <h3 className="font-display text-xl font-bold">وصل طلب انضمامك</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            شكراً لاهتمامك بالانضمام إلى فريق Phoenix. سيراجع فريق الموارد البشرية طلبك ويتواصل معك لتحديد موعد المقابلة.
          </p>
        </motion.div>
      ) : (
        <motion.form key="form" action={action} noValidate exit={{ opacity: 0 }} className="relative grid gap-4 sm:grid-cols-2" encType="multipart/form-data">
          <Honeypot />
          <Field id="full_name" label="الاسم الكامل" required error={fe.full_name}>
            <Input id="full_name" name="full_name" autoComplete="name" required {...inv("full_name")} />
          </Field>
          <Field id="age" label="العمر" required error={fe.age}>
            <Input id="age" name="age" type="number" inputMode="numeric" min={18} max={70} required {...inv("age")} />
          </Field>
          <Field id="phone" label="رقم الهاتف" required error={fe.phone}>
            <Input id="phone" name="phone" type="tel" dir="ltr" className="text-right" placeholder="07xx xxx xxxx" autoComplete="tel" required {...inv("phone")} />
          </Field>
          <Field id="whatsapp" label="رقم واتساب" error={fe.whatsapp} hint="اتركه فارغاً إذا كان نفس رقم الهاتف">
            <Input id="whatsapp" name="whatsapp" type="tel" dir="ltr" className="text-right" placeholder="07xx xxx xxxx" {...inv("whatsapp")} />
          </Field>
          <Field id="governorate" label="المحافظة" required error={fe.governorate}>
            <Select id="governorate" name="governorate" defaultValue="" required {...inv("governorate")}>
              <option value="" disabled>اختر المحافظة</option>
              {GOVERNORATES.map((g) => <option key={g}>{g}</option>)}
            </Select>
          </Field>
          <Field id="area" label="المنطقة" required error={fe.area}>
            <Input id="area" name="area" required {...inv("area")} />
          </Field>
          <YesNo name="has_sales_experience" legend="هل لديك خبرة في المبيعات؟" error={fe.has_sales_experience} />
          <YesNo name="has_transport" legend="هل لديك وسيلة نقل؟" error={fe.has_transport} />
          <Field id="availability" label="أوقات العمل المتاحة" required error={fe.availability} className="sm:col-span-2">
            <Select id="availability" name="availability" defaultValue="" required {...inv("availability")}>
              <option value="" disabled>اختر</option>
              <option>دوام كامل</option>
              <option>دوام جزئي — صباحي</option>
              <option>دوام جزئي — مسائي</option>
              <option>أيام محددة في الأسبوع</option>
            </Select>
          </Field>
          <Field id="experience" label="الخبرات السابقة" error={fe.experience} className="sm:col-span-2">
            <Textarea id="experience" name="experience" rows={3} placeholder="أعمالك السابقة، المجالات التي عملت بها…" />
          </Field>
          <Field id="motivation" label="لماذا ترغب بالانضمام إلى Phoenix؟" required error={fe.motivation} className="sm:col-span-2">
            <Textarea id="motivation" name="motivation" rows={3} required {...inv("motivation")} />
          </Field>
          <Field id="cv" label="السيرة الذاتية" error={fe.cv} hint="PDF أو Word أو صورة — حتى 5 ميغابايت" className="sm:col-span-2">
            <Input id="cv" name="cv" type="file" accept=".pdf,.doc,.docx,image/jpeg,image/png,image/webp"
              className="h-auto py-2 file:me-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:text-foreground" />
          </Field>
          <div className="grid gap-3 sm:col-span-2">
            <FormMessage error={state?.error} />
            <SubmitButton variant="fire" size="lg" className="w-full sm:w-auto sm:justify-self-start"><Rocket /> قدّم طلب الانضمام</SubmitButton>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
