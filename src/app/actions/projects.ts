"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, requireUser } from "@/lib/auth/dal";
import { formObject, toActionError, zDate, zodToState, zOpt, zOptDate, zOptMoney, zOptUuid, type ActionState } from "@/lib/actions";

const STAFF_OR_SALES = ["super_admin", "admin", "sales_manager", "sales_rep"];
const phone = z.string().trim().transform((v) => v.replace(/[\s-]/g, "")).refine((v) => /^\+?\d{8,15}$/.test(v), "رقم هاتف غير صحيح");

const projectSchema = z.object({
  customer_id: zOptUuid,
  owner_name: z.string().trim().max(120).optional(),
  phone: z.string().optional(),
  whatsapp: z.string().trim().max(30).optional(),
  project_name: z.string().trim().min(2, "اكتب اسم المشروع").max(160),
  activity_type: zOpt(120),
  governorate: z.string().trim().min(2, "اختر المحافظة").max(60),
  city: zOpt(80),
  address: zOpt(300),
  product_id: z.string().uuid("اختر المنتج"),
  plan_id: zOptUuid,
  status: z.enum(["lead_new", "visited", "interested", "awaiting_agreement", "agreed"]).default("lead_new"),
  agreed_price: zOptMoney,
  billing_cycle: z.enum(["monthly", "quarterly", "semiannual", "yearly", "one_time"]).default("monthly"),
  start_date: zOptDate,
  end_date: zOptDate,
  notes: zOpt(4000),
  promoter_id: zOptUuid,
});

export async function createProjectAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!STAFF_OR_SALES.includes(me.role)) return { error: "لا تملك صلاحية." };
  const parsed = projectSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (!d.customer_id) {
    if (!d.owner_name || d.owner_name.length < 2) return { error: "اكتب اسم صاحب المشروع.", fieldErrors: { owner_name: "مطلوب" } };
    const p = phone.safeParse(d.phone ?? "");
    if (!p.success) return { error: "رقم الهاتف غير صحيح.", fieldErrors: { phone: "رقم غير صحيح" } };
    d.phone = p.data;
  }
  if (d.start_date && d.end_date && d.end_date < d.start_date) return { error: "تاريخ النهاية قبل تاريخ البداية.", fieldErrors: { end_date: "غير صحيح" } };
  let id: string | undefined;
  try {
    const row = await db.asUser(me.id, (q) => q.one<{ id: string }>("select app.rep_create_project($1::jsonb) as id", [JSON.stringify({
      ...d, customer_id: d.customer_id ?? "", plan_id: d.plan_id ?? "", agreed_price: d.agreed_price ?? "", start_date: d.start_date ?? "", end_date: d.end_date ?? "", promoter_id: d.promoter_id ?? "",
    })]));
    id = row?.id;
    revalidatePath("/admin/projects"); revalidatePath("/sales/projects");
  } catch (e) {
    return toActionError(e);
  }
  redirect(`${me.role === "sales_rep" || me.role === "sales_manager" ? "/sales/projects" : "/admin/projects"}/${id}?created=1`);
}

/** Pre-sale pipeline update (sales or admin) — the DB guard blocks anything else for sales. */
export async function updateProjectPipelineAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!STAFF_OR_SALES.includes(me.role)) return { error: "لا تملك صلاحية." };
  const parsed = z.object({
    id: z.string().uuid(),
    status: z.enum(["lead_new", "visited", "interested", "awaiting_agreement", "agreed"]),
    plan_id: zOptUuid,
    agreed_price: zOptMoney,
    billing_cycle: z.enum(["monthly", "quarterly", "semiannual", "yearly", "one_time"]),
    start_date: zOptDate,
    end_date: zOptDate,
    notes: zOpt(4000),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    const r = await db.asUser(me.id, (q) => q.query(
      `update projects set status=$2, plan_id=$3, agreed_price=$4, billing_cycle=$5, proposed_start_date=$6, proposed_end_date=$7, notes=$8
        where id=$1 and deleted_at is null and status in ('lead_new','visited','interested','awaiting_agreement','agreed') returning id`,
      [d.id, d.status, d.plan_id, d.agreed_price, d.billing_cycle, d.start_date, d.end_date, d.notes]));
    if (!r.length) return { error: "لا يمكن تعديل هذا المشروع (معتمد أو غير متاح لك)." };
    revalidatePath(`/admin/projects/${d.id}`); revalidatePath(`/sales/projects/${d.id}`);
    return { ok: true, message: "تم حفظ المشروع" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function addCommunicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!STAFF_OR_SALES.includes(me.role)) return { error: "لا تملك صلاحية." };
  const parsed = z.object({
    project_id: z.string().uuid(),
    channel: z.enum(["visit", "call", "whatsapp", "meeting", "email", "note"]),
    summary: z.string().trim().min(2, "اكتب ملخص التواصل").max(4000),
    next_follow_up_at: z.string().optional().transform((v) => (v ? new Date(v + ":00+03:00").toISOString() : null)),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("insert into project_communications (project_id, author_id, channel, summary, next_follow_up_at) values ($1, app.current_user_id(), $2, $3, $4)",
      [d.project_id, d.channel, d.summary, d.next_follow_up_at]));
    revalidatePath(`/admin/projects/${d.project_id}`); revalidatePath(`/sales/projects/${d.project_id}`);
    return { ok: true, message: "تم تسجيل التواصل" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function approveProjectAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("subscriptions.manage");
  const parsed = z.object({
    id: z.string().uuid(),
    start_date: zDate,
    price: zOptMoney,
    billing_cycle: z.enum(["monthly", "quarterly", "semiannual", "yearly", "one_time"]),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  let id: string | undefined;
  try {
    const row = await db.asUser(me.id, (q) => q.one<{ id: string }>("select app.approve_project($1, $2, $3, $4) as id", [d.id, d.start_date, d.price, d.billing_cycle]));
    id = row?.id;
    revalidatePath(`/admin/projects/${d.id}`);
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/admin/subscriptions/${id}`);
}

export async function reassignProjectAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("projects.manage");
  const parsed = z.object({ id: z.string().uuid(), promoter_id: zOptUuid }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  try {
    const r = await db.asUser(me.id, (q) => q.query(
      "update projects set promoter_id=$2 where id=$1 and status in ('lead_new','visited','interested','awaiting_agreement','agreed') returning id", [parsed.data.id, parsed.data.promoter_id]));
    if (!r.length) return { error: "لا يمكن تغيير المروج بعد اعتماد المشروع (العمولة مرتبطة به)." };
    revalidatePath(`/admin/projects/${parsed.data.id}`);
    return { ok: true, message: "تم تغيير المروج" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function archiveProjectAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("projects.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  try {
    const r = await db.asUser(me.id, (q) => q.query(
      "update projects set deleted_at = now() where id=$1 and status in ('lead_new','visited','interested','awaiting_agreement','agreed') returning id", [id]));
    if (!r.length) return { error: "لا يمكن أرشفة مشروع له اشتراك — ألغِ الاشتراك بدلاً من ذلك." };
    revalidatePath("/admin/projects");
    return { ok: true, message: "تمت أرشفة المشروع" };
  } catch (e) {
    return toActionError(e);
  }
}
