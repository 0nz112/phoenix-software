"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { saveUpload } from "@/lib/storage";
import { formObject, toActionError, zDate, zodToState, zOpt, type ActionState } from "@/lib/actions";

const METHODS = ["cash", "zaincash", "qi_card", "bank_transfer", "card", "other"] as const;

export async function recordExpenseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("expenses.manage");
  const parsed = z.object({
    category: z.enum(["salaries", "rent", "marketing", "operations", "hosting", "transport", "equipment", "taxes", "other"]),
    description: z.string().trim().min(3, "اكتب الوصف").max(500),
    amount: z.preprocess((v) => String(v ?? "").replace(/,/g, ""), z.coerce.number({ message: "اكتب المبلغ" }).positive("المبلغ يجب أن يكون أكبر من صفر").max(1e12)),
    expense_date: zDate,
    vendor: zOpt(160), reference: zOpt(120),
  }).safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  const file = fd.get("attachment");
  try {
    let path: string | null = null;
    if (file instanceof File && file.size > 0) path = (await saveUpload(file, "attachments")).path;
    await db.asUser(me.id, async (q) => {
      const row = await q.one<{ id: string }>("select app.record_expense($1, $2, $3, $4, $5, $6) as id", [d.category, d.description, d.amount, d.expense_date, d.vendor, d.reference]);
      if (path && file instanceof File) {
        await q.query("insert into files (visibility, path, original_name, mime_type, size_bytes, owner_id, entity_type, entity_id) values ('private', $1, $2, $3, $4, app.current_user_id(), 'expense', $5)",
          [path, file.name.slice(0, 200), file.type, file.size, row!.id]);
      }
    });
    revalidatePath("/admin/finance/expenses"); revalidatePath("/admin/finance");
    return { ok: true, message: "تم تسجيل المصروف" };
  } catch (e) {
    if (e instanceof Error && /الملف|ميغابايت/.test(e.message)) return { error: e.message, fieldErrors: { attachment: e.message } };
    return toActionError(e);
  }
}

export async function reverseExpenseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("expenses.manage");
  const parsed = z.object({ id: z.string().uuid(), reason: z.string().trim().min(3, "اكتب السبب").max(300) }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  try {
    await db.asUser(me.id, (q) => q.query("select app.reverse_expense($1, $2)", [parsed.data.id, parsed.data.reason]));
    revalidatePath("/admin/finance/expenses");
    return { ok: true, message: "تم عكس المصروف" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function approveCommissionsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("commissions.approve");
  const ids = fd.getAll("ids").map(String).filter((v) => /^[0-9a-f-]{36}$/i.test(v));
  if (!ids.length) return { error: "اختر عمولة واحدة على الأقل." };
  try {
    const n = await db.asUser(me.id, (q) => q.one<{ n: number }>("select app.approve_commissions($1::uuid[]) as n", [ids]));
    revalidatePath("/admin/finance/commissions");
    const skipped = ids.length - (n?.n ?? 0);
    return { ok: true, message: `تم اعتماد ${n?.n ?? 0} عمولة${skipped ? ` (تم تجاوز ${skipped} لم يحن موعد اعتمادها)` : ""}` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function recordPayoutAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("payouts.record");
  const parsed = z.object({
    promoter_id: z.string().uuid(), method: z.enum(METHODS), reference: zOpt(120), notes: zOpt(500),
    paid_at: z.string().optional().transform((v) => (v ? new Date(v + ":00+03:00").toISOString() : new Date().toISOString())),
  }).safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const ids = fd.getAll("ids").map(String).filter((v) => /^[0-9a-f-]{36}$/i.test(v));
  if (!ids.length) return { error: "لا توجد عمولات معتمدة للصرف." };
  const d = parsed.data;
  try {
    await db.asUser(me.id, (q) => q.query("select app.record_payout($1, $2::uuid[], $3, $4, $5, $6)", [d.promoter_id, ids, d.method, d.reference, d.paid_at, d.notes]));
    revalidatePath("/admin/finance/commissions"); revalidatePath("/admin/finance");
    return { ok: true, message: "تم تسجيل صرف المستحقات" };
  } catch (e) {
    return toActionError(e);
  }
}
