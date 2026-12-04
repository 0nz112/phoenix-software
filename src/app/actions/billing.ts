"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formObject, toActionError, zodToState, zOpt, zOptMoney, type ActionState } from "@/lib/actions";

const METHODS = ["cash", "zaincash", "qi_card", "bank_transfer", "card", "other"] as const;
const paidAt = z.string().optional().transform((v) => (v ? new Date(v + ":00+03:00").toISOString() : new Date().toISOString()));

function refresh(subId?: string | null) {
  revalidatePath("/admin/subscriptions");
  if (subId) revalidatePath(`/admin/subscriptions/${subId}`);
  revalidatePath("/admin/finance");
  revalidatePath("/admin");
}

export async function recordPaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("payments.record");
  const parsed = z.object({ invoice_id: z.string().uuid(), method: z.enum(METHODS), paid_at: paidAt, reference: zOpt(120), notes: zOpt(1000), sub_id: z.string().optional() }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    const row = await db.asUser(me.id, (q) => q.one<{ id: string }>("select app.record_payment($1, $2, $3, $4, $5) as id", [d.invoice_id, d.method, d.paid_at, d.reference, d.notes]));
    refresh(d.sub_id);
    return { ok: true, message: "تم تسجيل الدفعة وإصدار الإيصال", id: row?.id };
  } catch (e) {
    return toActionError(e);
  }
}

export async function createRenewalInvoiceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("subscriptions.manage");
  const parsed = z.object({ sub_id: z.string().uuid(), periods: z.coerce.number().int().min(1).max(36), price: zOptMoney }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("select app.create_renewal_invoice($1, $2, $3)", [d.sub_id, d.periods, d.price]));
    refresh(d.sub_id);
    return { ok: true, message: "تم إصدار فاتورة التجديد" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function renewAndPayAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("payments.record");
  const parsed = z.object({ sub_id: z.string().uuid(), periods: z.coerce.number().int().min(1).max(36), method: z.enum(METHODS), paid_at: paidAt, reference: zOpt(120) }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("select app.renew_subscription($1, $2, $3, $4, $5)", [d.sub_id, d.method, d.paid_at, d.reference, d.periods]));
    refresh(d.sub_id);
    return { ok: true, message: "تم التجديد وتسجيل الدفعة" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setSubscriptionStatusAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("subscriptions.manage");
  const parsed = z.object({ sub_id: z.string().uuid(), status: z.enum(["active", "suspended", "cancelled"]), reason: zOpt(500) }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("select app.set_subscription_status($1, $2, $3)", [d.sub_id, d.status, d.reason]));
    refresh(d.sub_id);
    return { ok: true, message: d.status === "active" ? "تمت إعادة التفعيل" : d.status === "suspended" ? "تم إيقاف الاشتراك" : "تم إلغاء الاشتراك" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function voidInvoiceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("payments.record");
  const parsed = z.object({ invoice_id: z.string().uuid(), reason: z.string().trim().min(3, "اكتب السبب").max(500), sub_id: z.string().optional() }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  try {
    await db.asUser(me.id, (q) => q.query("select app.void_invoice($1, $2)", [parsed.data.invoice_id, parsed.data.reason]));
    refresh(parsed.data.sub_id);
    return { ok: true, message: "تم إلغاء الفاتورة" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function reversePaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("payments.reverse");
  const parsed = z.object({ payment_id: z.string().uuid(), reason: z.string().trim().min(3, "اكتب سبب العكس").max(500), sub_id: z.string().optional() }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  try {
    await db.asUser(me.id, (q) => q.query("select app.reverse_payment($1, $2)", [parsed.data.payment_id, parsed.data.reason]));
    refresh(parsed.data.sub_id);
    return { ok: true, message: "تم عكس الدفعة وعكس العمولة المرتبطة بها" };
  } catch (e) {
    return toActionError(e);
  }
}
