"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formObject, toActionError, zodToState, type ActionState } from "@/lib/actions";

const s = (max = 200) => z.string().trim().max(max).optional().transform((v) => v ?? "");
const url = s(300).refine((v) => !v || /^https:\/\//.test(v), "يجب أن يبدأ الرابط بـ https://");

export async function saveCompanyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("settings.manage");
  const parsed = z.object({
    company_name: z.string().trim().min(2).max(80), legal_name: s(160),
    phone: s(30), whatsapp: s(30), email: s(200), address: s(300),
    instagram: url, facebook: url, tiktok: url, telegram: url,
    default_theme: z.enum(["dark", "light"]), login_identifier: z.enum(["email", "username", "both"]),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query(
      `update company_settings set company_name=$1, legal_name=$2, contact=$3::jsonb, social_links=$4::jsonb, default_theme=$5, login_identifier=$6, updated_by=app.current_user_id() where id = 1`,
      [d.company_name, d.legal_name, JSON.stringify({ phone: d.phone, whatsapp: d.whatsapp, email: d.email, address: d.address }),
        JSON.stringify({ instagram: d.instagram, facebook: d.facebook, tiktok: d.tiktok, telegram: d.telegram }), d.default_theme, d.login_identifier]));
    revalidatePath("/", "layout");
    return { ok: true, message: "تم حفظ بيانات الشركة" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function saveBusinessRulesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("settings.manage");
  const parsed = z.object({
    expiring_soon_days: z.coerce.number().int().min(1).max(60),
    reminder_days: z.string().transform((v) => [...new Set(v.split(/[,،\s]+/).filter(Boolean).map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 60).sort((a, b) => b - a)),
    grace_days: z.coerce.number().int().min(0).max(60),
    first_sale_type: z.enum(["percent", "fixed"]),
    first_sale_value: z.coerce.number().min(0).max(1e10),
    renewal_percent: z.coerce.number().min(0).max(100),
    renewal_eligible_months: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int().min(1).max(120).nullable()),
    hold_days: z.coerce.number().int().min(0).max(365),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (d.first_sale_type === "percent" && d.first_sale_value > 100) return { error: "النسبة بين 0 و 100.", fieldErrors: { first_sale_value: "0–100" } };
  try {
    await db.asUser(me.id, (q) => q.query("update company_settings set subscription_settings=$1::jsonb, default_commission=$2::jsonb, updated_by=app.current_user_id() where id = 1", [
      JSON.stringify({ expiring_soon_days: d.expiring_soon_days, reminder_days: d.reminder_days, grace_days: d.grace_days }),
      JSON.stringify({ first_sale_type: d.first_sale_type, first_sale_value: d.first_sale_value, renewal_percent: d.renewal_percent, renewal_eligible_months: d.renewal_eligible_months, hold_days: d.hold_days }),
    ]));
    revalidatePath("/admin/settings");
    return { ok: true, message: "تم حفظ قواعد العمل" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function saveTemplateAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("settings.manage");
  const parsed = z.object({ key: z.string().min(2).max(60), title: z.string().trim().min(2).max(120), body: z.string().trim().min(5).max(2000), is_active: z.preprocess((v) => v === "on", z.boolean()) }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("update notification_templates set title=$2, body=$3, is_active=$4, updated_by=app.current_user_id() where key=$1", [d.key, d.title, d.body, d.is_active]));
    revalidatePath("/admin/settings");
    return { ok: true, message: "تم حفظ القالب" };
  } catch (e) {
    return toActionError(e);
  }
}
