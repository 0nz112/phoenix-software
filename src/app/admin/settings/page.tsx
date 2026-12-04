import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { isEmailConfigured } from "@/lib/notify/email";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { CheckField, SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { saveBusinessRulesAction, saveCompanyAction, saveTemplateAction } from "./actions";

type Settings = { company_name: string; legal_name: string | null; contact: Record<string, string>; social_links: Record<string, string>; default_theme: string; login_identifier: string;
  subscription_settings: { expiring_soon_days: number; reminder_days: number[]; grace_days: number };
  default_commission: { first_sale_type: string; first_sale_value: number; renewal_percent: number; renewal_eligible_months: number | null; hold_days: number } };

export default async function SettingsPage() {
  const me = await requirePermission("settings.manage");
  const { st, templates } = await db.asUser(me.id, async (q) => ({
    st: (await q.one<Settings>("select * from company_settings where id = 1"))!,
    templates: await q.query<{ key: string; channel: string; title: string; body: string; is_active: boolean }>("select key, channel, title, body, is_active from notification_templates order by key"),
  }));
  const c = st.contact ?? {}, so = st.social_links ?? {}, ss = st.subscription_settings, dc = st.default_commission;
  return (
    <>
      <PageHeader title="إعدادات الشركة" description="هذه البيانات تظهر في الموقع والإيصالات والرسائل." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="بيانات الشركة والتواصل">
          <ActionForm action={saveCompanyAction} className="sm:grid-cols-2">
            <TextField name="company_name" label="اسم الشركة" required defaultValue={st.company_name} />
            <TextField name="legal_name" label="الاسم القانوني (يظهر في الإيصالات)" defaultValue={st.legal_name ?? ""} />
            <TextField name="phone" label="هاتف الشركة" dir="ltr" defaultValue={c.phone} />
            <TextField name="whatsapp" label="واتساب الشركة" dir="ltr" defaultValue={c.whatsapp} hint="يُستخدم لأزرار واتساب في الموقع" />
            <TextField name="email" label="البريد" type="email" dir="ltr" defaultValue={c.email} />
            <TextField name="address" label="العنوان" defaultValue={c.address} />
            <TextField name="instagram" label="Instagram" dir="ltr" defaultValue={so.instagram} placeholder="https://" />
            <TextField name="facebook" label="Facebook" dir="ltr" defaultValue={so.facebook} placeholder="https://" />
            <TextField name="tiktok" label="TikTok" dir="ltr" defaultValue={so.tiktok} placeholder="https://" />
            <TextField name="telegram" label="Telegram" dir="ltr" defaultValue={so.telegram} placeholder="https://" />
            <SelectField name="default_theme" label="الوضع الافتراضي" options={{ dark: "داكن", light: "فاتح" }} defaultValue={st.default_theme} />
            <SelectField name="login_identifier" label="الدخول بواسطة" options={{ both: "البريد أو اسم المستخدم", email: "البريد فقط", username: "اسم المستخدم فقط" }} defaultValue={st.login_identifier} />
            <div className="sm:col-span-2"><SubmitButton variant="fire">حفظ</SubmitButton></div>
          </ActionForm>
        </Section>
        <Section title="قواعد الاشتراكات والعمولة الافتراضية">
          <ActionForm action={saveBusinessRulesAction} className="sm:grid-cols-2">
            <TextField name="expiring_soon_days" label="«ينتهي قريباً» قبل (يوم)" inputMode="numeric" dir="ltr" defaultValue={String(ss.expiring_soon_days)} />
            <TextField name="grace_days" label="فترة السماح بعد الانتهاء (يوم)" inputMode="numeric" dir="ltr" defaultValue={String(ss.grace_days)} />
            <TextField name="reminder_days" label="أيام التذكير قبل الانتهاء" dir="ltr" defaultValue={ss.reminder_days.join(", ")} hint="مثال: 7, 3, 1, 0" className="sm:col-span-2" />
            <p className="text-sm font-semibold sm:col-span-2">العقد الافتراضي للمروجين الجدد</p>
            <SelectField name="first_sale_type" label="نوع عمولة البيع الأول" options={{ percent: "نسبة %", fixed: "مبلغ ثابت" }} defaultValue={dc.first_sale_type} />
            <TextField name="first_sale_value" label="القيمة" inputMode="decimal" dir="ltr" defaultValue={String(dc.first_sale_value)} />
            <TextField name="renewal_percent" label="نسبة التجديد %" inputMode="decimal" dir="ltr" defaultValue={String(dc.renewal_percent)} />
            <TextField name="renewal_eligible_months" label="مدة استحقاق التجديد (أشهر)" inputMode="numeric" dir="ltr" defaultValue={dc.renewal_eligible_months?.toString() ?? ""} hint="فارغ = دائماً" />
            <TextField name="hold_days" label="أيام التعليق قبل الاعتماد" inputMode="numeric" dir="ltr" defaultValue={String(dc.hold_days)} />
            <div className="sm:col-span-2"><SubmitButton variant="fire">حفظ</SubmitButton></div>
          </ActionForm>
        </Section>
      </div>
      <Section title="قوالب رسائل التذكير" className="mt-6" actions={<Badge variant="secondary">المتغيرات: {"{{customer_name}} {{business_name}} {{product_name}} {{end_date}} {{days_left}}"}</Badge>}>
        <p className="mb-4 text-sm text-muted-foreground">
          تُستخدم هذه القوالب في أزرار «تذكير واتساب» التي تفتح المحادثة برسالة جاهزة. الإرسال التلقائي عبر واتساب يحتاج ربط مزوّد رسمي (WhatsApp Business API) ولن يُعرض أي شيء كـ«مُرسل» قبل الربط.
          البريد الإلكتروني: {isEmailConfigured() ? <Badge variant="success">مربوط</Badge> : <Badge variant="warning">غير مربوط — أضف RESEND_API_KEY و EMAIL_FROM</Badge>}
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          {templates.map((t) => (
            <ActionForm key={t.key} action={saveTemplateAction} className="rounded-[var(--radius-lg)] border border-border p-4">
              <input type="hidden" name="key" value={t.key} />
              <TextField name="title" label="العنوان" defaultValue={t.title} />
              <TextAreaField name="body" label="النص" rows={4} defaultValue={t.body} />
              <CheckField name="is_active" label="مفعّل" defaultChecked={t.is_active} />
              <div><SubmitButton variant="secondary" size="sm">حفظ القالب</SubmitButton></div>
            </ActionForm>
          ))}
        </div>
      </Section>
    </>
  );
}
