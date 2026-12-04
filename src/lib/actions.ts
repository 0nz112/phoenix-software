import "server-only";
import { z } from "zod";
import { dbErrorKind } from "@/lib/db";

export type ActionState = { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string>; id?: string; secret?: string } | undefined;

const DB_MESSAGES: Record<string, string> = {
  "project already approved": "تم اعتماد هذا المشروع مسبقاً.",
  "a positive subscription price is required": "حدّد سعر اشتراك أكبر من صفر.",
  "invoice is not open for payment": "هذه الفاتورة ليست مفتوحة للدفع.",
  "payment date cannot be in the future": "تاريخ الدفع لا يمكن أن يكون في المستقبل.",
  "an open renewal invoice already exists": "توجد فاتورة تجديد مفتوحة لهذا الاشتراك — سجّل دفعها أو ألغها أولاً.",
  "only active, suspended or expired subscriptions can be renewed": "لا يمكن تجديد اشتراك بانتظار الدفع أو ملغى.",
  "a contract revision cannot start in the past": "لا يمكن أن يبدأ تعديل العقد بتاريخ سابق.",
  "new contract must start after the current one": "يجب أن يبدأ العقد الجديد بعد بداية العقد الحالي.",
  "all commissions must be approved, unpaid and belong to this promoter": "يجب أن تكون كل العمولات المختارة معتمدة وغير مصروفة وتعود لنفس المروج.",
  "only a super admin can manage admin accounts": "فقط المدير العام يمكنه إدارة حسابات المدراء.",
  "you cannot change your own role": "لا يمكنك تغيير دورك بنفسك.",
  "you cannot deactivate yourself": "لا يمكنك تعطيل حسابك بنفسك.",
  "customer not found or already linked": "العميل غير موجود أو مرتبط بحساب مسبقاً.",
  "lead already converted": "تم تحويل هذا الطلب إلى مشروع مسبقاً.",
  "product not found or inactive": "المنتج غير موجود أو غير منشور.",
  "plan does not belong to product": "الباقة لا تتبع هذا المنتج.",
  "only unpaid invoices can be voided": "يمكن إلغاء الفواتير غير المدفوعة فقط.",
  "cancel the subscription instead": "لإلغاء الفاتورة الأولى ألغِ الاشتراك نفسه.",
  "a reason is required": "اكتب السبب.",
  "only a suspended, unexpired subscription can be reactivated": "يمكن إعادة تفعيل اشتراك موقوف وغير منتهٍ فقط.",
  "only an active subscription can be suspended": "يمكن إيقاف الاشتراكات النشطة فقط.",
  "subscription is cancelled": "الاشتراك ملغى.",
  "a renewal request is already open": "لديك طلب تجديد مفتوح بالفعل لهذا الاشتراك.",
  "your sales account is not active": "حساب المبيعات الخاص بك غير مفعّل.",
  "project is already approved; only management can change it": "المشروع معتمد — التعديل من صلاحية الإدارة فقط.",
  "sales reps cannot activate subscriptions": "تفعيل الاشتراك من صلاحية الإدارة فقط.",
  "amount must be positive": "المبلغ يجب أن يكون أكبر من صفر.",
  "payout total must be positive": "مجموع الصرف يجب أن يكون أكبر من صفر.",
};

/** Convert any thrown DB / validation error into a user-facing Arabic message. */
export function toActionError(e: unknown): ActionState {
  const msg = (e as { message?: string })?.message ?? "";
  if (DB_MESSAGES[msg]) return { error: DB_MESSAGES[msg] };
  switch (dbErrorKind(e)) {
    case "forbidden": return { error: "لا تملك صلاحية تنفيذ هذا الإجراء." };
    case "conflict": return { error: "القيمة مستخدمة مسبقاً (مكررة). تحقق من البريد أو اسم المستخدم أو الرابط." };
    case "invalid": return { error: "بيانات غير صالحة. راجع الحقول." };
    case "not_found": return { error: "العنصر غير موجود." };
    case "rate_limited": return { error: msg ? DB_MESSAGES[msg] ?? "تم تنفيذ الطلب مسبقاً." : "تم تنفيذ الطلب مسبقاً." };
  }
  if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e; // redirect / notFound
  console.error(e);
  return { error: "حدث خطأ غير متوقع. حاول مرة أخرى." };
}

export function zodToState(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
  return { error: "يرجى مراجعة الحقول المظللة.", fieldErrors };
}

export const zText = (min = 1, max = 500, msg = "حقل مطلوب") => z.string().trim().min(min, msg).max(max);
export const zOpt = (max = 2000) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
export const zMoney = z.coerce.number({ message: "اكتب رقماً" }).min(0, "لا يمكن أن يكون سالباً").max(1e12);
export const zOptMoney = z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/,/g, "")), z.coerce.number().min(0).max(1e12).nullable());
export const zUuid = z.string().uuid("اختيار غير صالح");
export const zOptUuid = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid().nullable());
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ غير صالح");
export const zOptDate = z.preprocess((v) => (v === "" || v == null ? null : v), zDate.nullable());
export const zBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export function formObject(fd: FormData) {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (!k.startsWith("$ACTION")) o[k] = typeof v === "string" ? v : v;
  return o;
}
