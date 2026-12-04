"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission, requireRole } from "@/lib/auth/dal";
import { generateTemporaryPassword, hashPassword, passwordSchema } from "@/lib/auth/password";
import { ROLES } from "@/lib/auth/roles";
import { formObject, toActionError, zodToState, zOpt, zOptDate, zOptUuid, type ActionState } from "@/lib/actions";

const phone = z.string().trim().max(30).optional().transform((v) => v || null);

const userSchema = z.object({
  full_name: z.string().trim().min(2, "اكتب الاسم").max(120),
  email: z.string().trim().max(200).optional().transform((v) => v || null).refine((v) => !v || z.string().email().safeParse(v).success, "بريد غير صالح"),
  username: z.string().trim().max(40).optional().transform((v) => v || null).refine((v) => !v || /^[a-zA-Z0-9._-]{3,40}$/.test(v), "اسم المستخدم: 3–40 حرفاً إنجليزياً أو أرقام"),
  phone,
  whatsapp: phone,
  role: z.enum(ROLES, { message: "اختر الدور" }),
  password: z.string().optional().transform((v) => v || null),
  manager_id: zOptUuid,
  governorate: zOpt(60),
  city: zOpt(80),
  hire_date: zOptDate,
  first_sale_type: z.enum(["percent", "fixed"]).optional(),
  first_sale_value: z.string().optional(),
  renewal_percent: z.string().optional(),
  renewal_eligible_months: z.string().optional(),
  hold_days: z.string().optional(),
});

export async function createUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("users.manage");
  const parsed = userSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (!d.email && !d.username) return { error: "أدخل البريد الإلكتروني أو اسم المستخدم.", fieldErrors: { email: "مطلوب أحدهما", username: "مطلوب أحدهما" } };
  let secret: string | undefined;
  let password = d.password;
  if (password) {
    const p = passwordSchema.safeParse(password);
    if (!p.success) return { error: p.error.issues[0].message, fieldErrors: { password: p.error.issues[0].message } };
  } else {
    password = generateTemporaryPassword();
    secret = password;
  }
  const isSales = d.role === "sales_rep" || d.role === "sales_manager";
  const contract = isSales && d.first_sale_type
    ? {
        first_sale_type: d.first_sale_type,
        first_sale_value: Number(d.first_sale_value || 0),
        renewal_percent: Number(d.renewal_percent || 0),
        renewal_eligible_months: d.renewal_eligible_months || null,
        hold_days: d.hold_days || 0,
        effective_from: d.hire_date,
      }
    : undefined;
  try {
    const hash = await hashPassword(password);
    const row = await db.asUser(me.id, (q) =>
      q.one<{ id: string }>("select app.admin_create_user($1::jsonb) as id", [
        JSON.stringify({ ...d, password: undefined, password_hash: hash, must_change_password: true, contract }),
      ]),
    );
    revalidatePath("/admin/users");
    return { ok: true, message: "تم إنشاء الحساب", id: row?.id, secret };
  } catch (e) {
    return toActionError(e);
  }
}

export async function updateUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("users.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const parsed = userSchema.omit({ password: true }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (!d.email && !d.username) return { error: "أدخل البريد الإلكتروني أو اسم المستخدم." };
  try {
    await db.asUser(me.id, async (q) => {
      await q.query("select app.admin_update_user($1, $2::jsonb)", [id, JSON.stringify({
        full_name: d.full_name, email: d.email ?? "", username: d.username ?? "", phone: d.phone ?? "", whatsapp: d.whatsapp ?? "", role: d.role,
        ...(fd.has("manager_id") ? { manager_id: d.manager_id ?? "" } : {}),
      })]);
    });
    revalidatePath(`/admin/users/${id}`);
    return { ok: true, message: "تم حفظ التعديلات" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setUserActiveAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("users.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const active = fd.get("active") === "true";
  try {
    await db.asUser(me.id, (q) => q.query("select app.admin_set_user_active($1, $2)", [id, active]));
    revalidatePath("/admin/users");
    return { ok: true, message: active ? "تم تفعيل الحساب" : "تم تعطيل الحساب وإنهاء جلساته" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("users.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const temp = generateTemporaryPassword();
  try {
    const hash = await hashPassword(temp);
    await db.asUser(me.id, (q) => q.query("select app.admin_set_password($1, $2)", [id, hash]));
    return { ok: true, message: "تم تعيين كلمة مرور مؤقتة", secret: temp };
  } catch (e) {
    return toActionError(e);
  }
}

export async function togglePermissionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(["super_admin"]);
  const role = z.enum(["admin", "sales_manager", "sales_rep"]).parse(fd.get("role"));
  const perm = z.string().min(3).max(60).parse(fd.get("permission"));
  const enabled = fd.get("enabled") === "true";
  try {
    await db.asUser(me.id, (q) => q.query("select app.set_role_permission($1, $2, $3)", [role, perm, enabled]));
    revalidatePath("/admin/users/permissions");
    return { ok: true, message: "تم تحديث الصلاحية" };
  } catch (e) {
    return toActionError(e);
  }
}
