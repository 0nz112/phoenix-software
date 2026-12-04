"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { authenticate } from "@/lib/auth/login";
import { createSession, destroyOtherSessions, destroySession, requestMeta } from "@/lib/auth/session";
import { getCurrentUser } from "@/lib/auth/dal";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { homeForRole, safeNext } from "@/lib/auth/roles";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { isEmailConfigured, sendEmail } from "@/lib/notify/email";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; success?: string; values?: Record<string, string> } | undefined;

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "أدخل البريد الإلكتروني أو اسم المستخدم").max(200),
  password: z.string().min(1, "أدخل كلمة المرور").max(128),
  next: z.string().optional(),
});

const LOGIN_ERRORS = {
  invalid: "بيانات الدخول غير صحيحة",
  locked: "تم إيقاف الدخول مؤقتاً بسبب محاولات متكررة. حاول بعد 15 دقيقة أو تواصل مع الإدارة.",
  inactive: "هذا الحساب معطّل. تواصل مع إدارة Phoenix.",
  rate_limited: "محاولات كثيرة من هذا الجهاز. حاول لاحقاً.",
} as const;

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const values = { identifier: String(formData.get("identifier") ?? "").slice(0, 200) };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, values };
  const result = await authenticate(db, parsed.data.identifier, parsed.data.password, await requestMeta());
  if (!result.ok) return { error: LOGIN_ERRORS[result.reason], values };
  await createSession(result.user.id);
  if (result.user.must_change_password) redirect("/account/change-password?required=1");
  redirect(safeNext(parsed.data.next, homeForRole(result.user.role)));
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

const changeSchema = z
  .object({
    current: z.string().min(1, "أدخل كلمة المرور الحالية"),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "كلمتا المرور غير متطابقتين", path: ["confirm"] })
  .refine((d) => d.password !== d.current, { message: "اختر كلمة مرور مختلفة عن الحالية", path: ["password"] });

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const parsed = changeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const row = await db.asSystem((q) => q.one<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]));
  if (!row || !(await verifyPassword(row.password_hash, parsed.data.current))) {
    return { error: "كلمة المرور الحالية غير صحيحة" };
  }
  const hash = await hashPassword(parsed.data.password);
  await db.asSystem((q) =>
    q.query("update users set password_hash = $2, must_change_password = false, password_changed_at = now() where id = $1", [user.id, hash]),
  );
  await destroyOtherSessions(user.id);
  redirect(homeForRole(user.role) + "?password=changed");
}

const forgotSchema = z.object({ identifier: z.string().trim().min(3, "أدخل البريد الإلكتروني أو اسم المستخدم").max(200) });

export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const generic = {
    success: isEmailConfigured()
      ? "إذا كان الحساب موجوداً ولديه بريد إلكتروني، فستصلك رسالة تحتوي رابط إعادة التعيين خلال دقائق."
      : "تم استلام طلبك. خدمة البريد غير مفعّلة حالياً، لذلك تواصل مع إدارة Phoenix لإعادة تعيين كلمة المرور.",
  };
  const ident = parsed.data.identifier.toLowerCase();
  const user = await db.asSystem((q) =>
    q.one<{ id: string; email: string | null; full_name: string }>(
      "select id, email, full_name from users where (email = $1::citext or username = $1::citext) and is_active and deleted_at is null",
      [ident],
    ),
  );
  if (!user?.email) return generic;
  const recent = await db.asSystem((q) =>
    q.one<{ n: number }>("select count(*)::int as n from password_reset_tokens where user_id = $1 and created_at > now() - interval '1 hour'", [user.id]),
  );
  if ((recent?.n ?? 0) >= 3) return generic;

  const token = generateToken();
  await db.asSystem((q) =>
    q.query("insert into password_reset_tokens (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [hashToken(token), user.id]),
  );
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/reset-password?token=${token}`;
  await sendEmail(
    user.email,
    "إعادة تعيين كلمة المرور — PHOENIX",
    `<div dir="rtl" style="font-family:Tahoma,sans-serif"><p>مرحباً ${escapeHtml(user.full_name)}،</p><p>لإعادة تعيين كلمة المرور اضغط على الرابط التالي (صالح لمدة ساعة واحدة):</p><p><a href="${link}">${link}</a></p><p>إذا لم تطلب ذلك فتجاهل هذه الرسالة.</p></div>`,
  );
  return generic;
}

const resetSchema = z
  .object({ token: z.string().min(20).max(100), password: passwordSchema, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: "كلمتا المرور غير متطابقتين", path: ["confirm"] });

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const hash = await hashPassword(parsed.data.password);
  const ok = await db.asSystem(async (q) => {
    const t = await q.one<{ user_id: string }>(
      `update password_reset_tokens set used_at = now()
        where token_hash = $1 and used_at is null and expires_at > now() returning user_id`,
      [hashToken(parsed.data.token)],
    );
    if (!t) return false;
    await q.query(
      "update users set password_hash = $2, must_change_password = false, password_changed_at = now(), failed_login_count = 0, locked_until = null where id = $1",
      [t.user_id, hash],
    );
    await q.query("delete from sessions where user_id = $1", [t.user_id]);
    return true;
  });
  if (!ok) return { error: "الرابط غير صالح أو منتهي الصلاحية. اطلب رابطاً جديداً." };
  redirect("/login?reset=1");
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
