"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formObject, toActionError, zodToState, zOptUuid, type ActionState } from "@/lib/actions";

export async function updateLeadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("leads.manage");
  const parsed = z.object({
    id: z.string().uuid(),
    status: z.enum(["new", "contacted", "qualified", "proposal", "lost"]),
    assigned_to: zOptUuid,
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    const r = await db.asUser(me.id, (q) => q.query("update leads set status=$2, assigned_to=$3 where id=$1 and status <> 'converted' returning id", [d.id, d.status, d.assigned_to]));
    if (!r.length) return { error: "لا يمكن تعديل طلب تم تحويله." };
    revalidatePath(`/admin/leads/${d.id}`);
    return { ok: true, message: "تم التحديث" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function addLeadNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("leads.manage");
  const parsed = z.object({
    lead_id: z.string().uuid(),
    note: z.string().trim().min(2, "اكتب الملاحظة").max(4000),
    next_follow_up_at: z.string().optional().transform((v) => (v ? new Date(v + ":00+03:00").toISOString() : null)),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("insert into lead_notes (lead_id, author_id, note, next_follow_up_at) values ($1, app.current_user_id(), $2, $3)", [d.lead_id, d.note, d.next_follow_up_at]));
    await db.asUser(me.id, (q) => q.query("update leads set status = 'contacted' where id = $1 and status = 'new'", [d.lead_id]));
    revalidatePath(`/admin/leads/${d.lead_id}`);
    return { ok: true, message: "تمت إضافة الملاحظة" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function convertLeadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("projects.manage");
  const parsed = z.object({
    id: z.string().uuid(),
    product_id: z.string().uuid("اختر المنتج"),
    plan_id: zOptUuid,
    promoter_id: zOptUuid,
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  let id: string | undefined;
  try {
    const row = await db.asUser(me.id, (q) => q.one<{ id: string }>("select app.convert_lead($1, $2::jsonb) as id", [d.id, JSON.stringify({ product_id: d.product_id, plan_id: d.plan_id ?? "", promoter_id: d.promoter_id ?? "" })]));
    id = row?.id;
    revalidatePath("/admin/leads");
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/admin/projects/${id}`);
}
