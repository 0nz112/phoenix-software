"use server";

import { z } from "zod";
import { db, dbErrorKind } from "@/lib/db";
import { requestMeta } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { saveUpload } from "@/lib/storage";

export type PublicFormState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))))
  .refine((v) => /^(\+?964|0)?7\d{9}$/.test(v) || /^\+?\d{8,15}$/.test(v), "رقم الهاتف غير صحيح");

const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);

const leadSchema = z.object({
  full_name: z.string().trim().min(2, "اكتب اسمك").max(120),
  business_name: z.string().trim().min(2, "اكتب اسم المشروع").max(160),
  phone,
  governorate: z.string().trim().min(2, "اختر المحافظة").max(60),
  city: optional(80),
  activity_type: z.string().trim().min(2, "اختر نوع النشاط").max(120),
  requested_service: z.string().trim().min(2, "اختر النظام المطلوب").max(160),
  product_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  description: z.string().trim().min(10, "صف احتياجات مشروعك باختصار (10 أحرف على الأقل)").max(4000),
  budget: optional(120),
  source: z.enum(["custom_request", "service_page", "website"]).default("custom_request"),
  website: z.string().max(0).optional(), // honeypot
});

function issuesToFields(issues: z.ZodIssue[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

export async function submitLeadAction(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const parsed = leadSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "يرجى مراجعة الحقول المظللة", fieldErrors: issuesToFields(parsed.error.issues) };
  if (parsed.data.website) return { ok: true }; // bot — pretend success
  const { ip, userAgent } = await requestMeta();
  if (!rateLimit(`lead:${ip ?? "unknown"}`, 8, 60 * 60 * 1000)) return { error: "أرسلت طلبات كثيرة. حاول بعد قليل أو تواصل معنا عبر واتساب." };
  const { website: _hp, ...data } = parsed.data;
  void _hp;
  try {
    await db.asPublic((q) => q.one("select app.submit_lead($1::jsonb)", [JSON.stringify({ ...data, meta: { ip, ua: userAgent?.slice(0, 200) } })]));
    return { ok: true };
  } catch (e) {
    const kind = dbErrorKind(e);
    if (kind === "rate_limited") return { error: "استلمنا طلبك مسبقاً من هذا الرقم. سيتواصل معك فريقنا قريباً." };
    if (kind === "invalid") return { error: "تحقق من الاسم ورقم الهاتف." };
    console.error("submit_lead failed", e);
    return { error: "حدث خطأ غير متوقع. حاول مرة أخرى." };
  }
}

const yes = z.enum(["yes", "no"]).transform((v) => v === "yes");

const applicationSchema = z.object({
  full_name: z.string().trim().min(3, "اكتب اسمك الكامل").max(120),
  phone,
  whatsapp: z.union([phone, z.literal("").transform(() => undefined)]).optional(),
  governorate: z.string().trim().min(2, "اختر المحافظة").max(60),
  area: z.string().trim().min(2, "اكتب المنطقة").max(120),
  age: z.coerce.number({ message: "اكتب عمرك" }).int().min(18, "يجب أن يكون العمر 18 سنة أو أكثر").max(70),
  experience: optional(4000),
  has_sales_experience: yes,
  has_transport: yes,
  availability: z.string().trim().min(2, "اختر أوقات العمل المتاحة").max(200),
  motivation: z.string().trim().min(10, "أخبرنا باختصار لماذا ترغب بالانضمام").max(4000),
  website: z.string().max(0).optional(),
});

export async function submitApplicationAction(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = applicationSchema.safeParse(raw);
  if (!parsed.success) return { error: "يرجى مراجعة الحقول المظللة", fieldErrors: issuesToFields(parsed.error.issues) };
  if (parsed.data.website) return { ok: true };
  const { ip } = await requestMeta();
  if (!rateLimit(`apply:${ip ?? "unknown"}`, 5, 60 * 60 * 1000)) return { error: "محاولات كثيرة. حاول لاحقاً." };

  let cvPath: string | undefined;
  const cv = formData.get("cv");
  if (cv instanceof File && cv.size > 0) {
    try {
      const saved = await saveUpload(cv, "cv");
      cvPath = saved.path;
      await db.asSystem((q) =>
        q.query("insert into files (visibility, path, original_name, mime_type, size_bytes, entity_type) values ('private', $1, $2, $3, $4, 'promoter_application')", [
          saved.path, cv.name.slice(0, 200), saved.mime, saved.size,
        ]),
      );
    } catch (e) {
      return { error: (e as Error).message || "تعذر رفع الملف", fieldErrors: { cv: (e as Error).message } };
    }
  }
  const { website: _hp, ...data } = parsed.data;
  void _hp;
  try {
    const row = await db.asPublic((q) =>
      q.one<{ id: string }>("select app.submit_promoter_application($1::jsonb) as id", [JSON.stringify({ ...data, cv_path: cvPath })]),
    );
    if (cvPath && row) await db.asSystem((q) => q.query("update files set entity_id = $1 where path = $2", [row.id, cvPath]));
    return { ok: true };
  } catch (e) {
    if (dbErrorKind(e) === "rate_limited") return { error: "استلمنا طلبك اليوم من هذا الرقم. سنتواصل معك قريباً." };
    console.error("submit_promoter_application failed", e);
    return { error: "حدث خطأ غير متوقع. حاول مرة أخرى." };
  }
}
