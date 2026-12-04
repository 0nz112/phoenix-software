"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { generateTemporaryPassword, hashPassword } from "@/lib/auth/password";
import { formObject, toActionError, zodToState, zOpt, type ActionState } from "@/lib/actions";

export async function updateCustomerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("customers.manage");
  const parsed = z.object({
    id: z.string().uuid(),
    full_name: z.string().trim().min(2, "اكتب الاسم").max(120),
    phone: z.string().trim().min(7, "رقم غير صحيح").max(30),
    whatsapp: zOpt(30), email: zOpt(200), governorate: zOpt(60), city: zOpt(80), address: zOpt(300), notes: zOpt(4000),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("update customers set full_name=$2, phone=$3, whatsapp=$4, email=$5, governorate=$6, city=$7, address=$8, notes=$9 where id=$1",
      [d.id, d.full_name, d.phone, d.whatsapp, d.email, d.governorate, d.city, d.address, d.notes]));
    revalidatePath(`/admin/customers/${d.id}`);
    return { ok: true, message: "تم حفظ بيانات العميل" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function createPortalAccountAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("users.manage");
  const parsed = z.object({
    customer_id: z.string().uuid(),
    username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,40}$/, "اسم المستخدم: أحرف إنجليزية/أرقام 3–40"),
    email: zOpt(200),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  const temp = generateTemporaryPassword();
  try {
    const hash = await hashPassword(temp);
    await db.asUser(me.id, async (q) => {
      const c = await q.one<{ full_name: string; phone: string; whatsapp: string | null }>("select full_name, phone, whatsapp from customers where id = $1", [d.customer_id]);
      if (!c) throw Object.assign(new Error("not found"), { code: "P0002" });
      await q.query("select app.admin_create_user($1::jsonb)", [JSON.stringify({
        role: "customer", customer_id: d.customer_id, full_name: c.full_name, phone: c.phone, whatsapp: c.whatsapp, username: d.username, email: d.email ?? "",
        password_hash: hash, must_change_password: true,
      })]);
    });
    revalidatePath(`/admin/customers/${d.customer_id}`);
    return { ok: true, message: "تم إنشاء حساب بوابة العميل", secret: temp };
  } catch (e) {
    return toActionError(e);
  }
}
