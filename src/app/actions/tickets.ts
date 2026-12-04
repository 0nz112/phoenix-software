"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, requireRole, requireUser } from "@/lib/auth/dal";
import { formObject, toActionError, zodToState, zOptUuid, type ActionState } from "@/lib/actions";

export async function requestRenewalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(["customer"]);
  const parsed = z.object({ sub_id: z.string().uuid(), note: z.string().trim().max(1000).optional() }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  try {
    await db.asUser(me.id, (q) => q.query("select app.customer_request_renewal($1, $2)", [parsed.data.sub_id, parsed.data.note ?? null]));
    revalidatePath("/portal");
    return { ok: true, message: "تم إرسال طلب التجديد — سيتواصل معك فريقنا قريباً" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function createTicketAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(["customer"]);
  const parsed = z.object({
    type: z.enum(["support", "change_request", "billing", "other"]),
    subscription_id: zOptUuid,
    subject: z.string().trim().min(3, "اكتب عنواناً واضحاً").max(160),
    description: z.string().trim().min(10, "اشرح المشكلة أو الطلب (10 أحرف على الأقل)").max(5000),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  let id: string | undefined;
  try {
    const row = await db.asUser(me.id, (q) => q.one<{ id: string }>(
      `insert into support_tickets (customer_id, subscription_id, type, subject, description, priority, created_by)
       values (app.my_customer_id(), $1, $2, $3, $4, $5, app.current_user_id()) returning id`, [d.subscription_id, d.type, d.subject, d.description, d.priority]));
    id = row?.id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/portal/tickets/${id}`);
}

export async function replyTicketAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = z.object({
    ticket_id: z.string().uuid(),
    body: z.string().trim().min(1, "اكتب الرد").max(5000),
    is_internal: z.preprocess((v) => v === "on", z.boolean()),
    status: z.enum(["open", "in_progress", "waiting_customer", "resolved", "closed", ""]).optional(),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  const staff = ["super_admin", "admin", "sales_manager"].includes(me.role);
  if (!staff && d.is_internal) return { error: "غير مسموح." };
  try {
    await db.asUser(me.id, async (q) => {
      await q.query("insert into ticket_messages (ticket_id, author_id, body, is_internal) values ($1, app.current_user_id(), $2, $3)", [d.ticket_id, d.body, d.is_internal]);
      if (staff && d.status) {
        await q.query("update support_tickets set status = $2::ticket_status, resolved_at = case when $2::text in ('resolved','closed') then coalesce(resolved_at, now()) else null end where id = $1", [d.ticket_id, d.status]);
      }
    });
    revalidatePath(`/portal/tickets/${d.ticket_id}`); revalidatePath(`/admin/tickets/${d.ticket_id}`);
    return { ok: true, message: d.is_internal ? "تمت إضافة الملاحظة الداخلية" : "تم إرسال الرد" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function updateTicketAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("tickets.manage");
  const parsed = z.object({
    id: z.string().uuid(),
    status: z.enum(["open", "in_progress", "waiting_customer", "resolved", "closed"]),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    assigned_to: zOptUuid,
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query(
      "update support_tickets set status=$2::ticket_status, priority=$3::ticket_priority, assigned_to=$4, resolved_at = case when $2::text in ('resolved','closed') then coalesce(resolved_at, now()) else null end where id=$1",
      [d.id, d.status, d.priority, d.assigned_to]));
    revalidatePath(`/admin/tickets/${d.id}`);
    return { ok: true, message: "تم تحديث الطلب" };
  } catch (e) {
    return toActionError(e);
  }
}
