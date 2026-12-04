"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission, getPermissions } from "@/lib/auth/dal";
import { generateTemporaryPassword, hashPassword } from "@/lib/auth/password";
import { formObject, toActionError, zodToState, zOpt, type ActionState } from "@/lib/actions";

const reviewSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "reviewing", "interview", "accepted", "rejected"]),
  interview_at: z.string().optional().transform((v) => (v ? new Date(v + ":00+03:00").toISOString() : null)),
  review_notes: zOpt(4000),
});

export async function reviewApplicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("applications.manage");
  const parsed = reviewSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    const n = await db.asUser(me.id, (q) => q.query(
      "update promoter_applications set status=$2, interview_at=$3, review_notes=$4, reviewed_by=app.current_user_id() where id=$1 and status <> 'converted' returning id",
      [d.id, d.status, d.interview_at, d.review_notes]));
    if (!n.length) return { error: "لا يمكن تعديل طلب تم تحويله إلى حساب." };
    revalidatePath(`/admin/applications/${d.id}`);
    return { ok: true, message: "تم تحديث الطلب" };
  } catch (e) {
    return toActionError(e);
  }
}

/** Accepted applicant → sales_rep account with the company's default commission contract. */
export async function convertApplicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("applications.manage");
  const perms = await getPermissions(me.id);
  if (!perms.has("users.manage")) return { error: "تحتاج صلاحية إدارة المستخدمين لإنشاء الحساب." };
  const id = z.string().uuid().parse(fd.get("id"));
  const username = z.string().trim().regex(/^[a-zA-Z0-9._-]{3,40}$/, "اسم المستخدم: أحرف إنجليزية/أرقام 3–40").safeParse(fd.get("username"));
  if (!username.success) return { error: username.error.issues[0].message, fieldErrors: { username: username.error.issues[0].message } };
  const temp = generateTemporaryPassword();
  try {
    const hash = await hashPassword(temp);
    const userId = await db.asUser(me.id, async (q) => {
      const a = await q.one<{ full_name: string; phone: string; whatsapp: string | null; governorate: string; area: string | null; status: string }>(
        "select full_name, phone, whatsapp, governorate, area, status from promoter_applications where id = $1 for update", [id]);
      if (!a) throw Object.assign(new Error("not found"), { code: "P0002" });
      if (a.status !== "accepted") throw new Error("ACCEPT_FIRST");
      const dc = (await q.one<{ c: Record<string, unknown> }>("select default_commission as c from company_settings where id = 1"))?.c ?? {};
      const row = await q.one<{ id: string }>("select app.admin_create_user($1::jsonb) as id", [JSON.stringify({
        full_name: a.full_name, username: username.data, phone: a.phone, whatsapp: a.whatsapp ?? a.phone, role: "sales_rep",
        password_hash: hash, must_change_password: true, governorate: a.governorate, city: a.area,
        contract: perms.has("promoters.manage_contracts") ? dc : undefined,
      })]);
      await q.query("update promoter_applications set status='converted', converted_user_id=$2, reviewed_by=app.current_user_id() where id=$1", [id, row!.id]);
      return row!.id;
    });
    revalidatePath("/admin/applications");
    return { ok: true, message: "تم إنشاء حساب المروج", id: userId, secret: temp };
  } catch (e) {
    if ((e as Error).message === "ACCEPT_FIRST") return { error: "غيّر حالة الطلب إلى «مقبول» أولاً." };
    return toActionError(e);
  }
}
