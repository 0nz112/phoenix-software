// Arabic labels and badge tones for every enum shown in the UI.
type Tone = "default" | "secondary" | "success" | "warning" | "destructive" | "info" | "outline";
export type Labeled = Record<string, { label: string; tone: Tone }>;

export const PROJECT_STATUS: Labeled = {
  lead_new: { label: "Lead جديد", tone: "info" },
  visited: { label: "تمت الزيارة", tone: "secondary" },
  interested: { label: "مهتم", tone: "info" },
  awaiting_agreement: { label: "بانتظار الاتفاق", tone: "warning" },
  agreed: { label: "تم الاتفاق", tone: "default" },
  activation_pending: { label: "قيد التفعيل", tone: "warning" },
  active: { label: "اشتراك نشط", tone: "success" },
  suspended: { label: "متوقف", tone: "destructive" },
  expired: { label: "منتهٍ", tone: "destructive" },
  cancelled: { label: "ملغى", tone: "secondary" },
};
export const PRE_SALE = ["lead_new", "visited", "interested", "awaiting_agreement", "agreed"] as const;

export const SUB_STATUS: Labeled = {
  pending: { label: "بانتظار الدفع", tone: "warning" },
  active: { label: "نشط", tone: "success" },
  expiring_soon: { label: "ينتهي قريباً", tone: "warning" },
  suspended: { label: "متوقف", tone: "destructive" },
  cancelled: { label: "ملغى", tone: "secondary" },
  expired: { label: "منتهٍ", tone: "destructive" },
};

export const CYCLE: Record<string, string> = {
  monthly: "شهري", quarterly: "كل 3 أشهر", semiannual: "كل 6 أشهر", yearly: "سنوي", one_time: "دفعة واحدة",
};

export const METHOD: Record<string, string> = {
  cash: "نقداً", zaincash: "زين كاش", qi_card: "كي كارد", bank_transfer: "تحويل بنكي", card: "بطاقة", other: "أخرى",
};

export const INVOICE_STATUS: Labeled = {
  issued: { label: "غير مدفوعة", tone: "warning" },
  paid: { label: "مدفوعة", tone: "success" },
  void: { label: "ملغاة", tone: "secondary" },
};
export const INVOICE_KIND: Record<string, string> = { initial: "اشتراك أولي", renewal: "تجديد", setup: "رسوم تأسيس", other: "أخرى" };
export const PAYMENT_KIND: Record<string, string> = { initial: "دفعة أولى", renewal: "تجديد", setup_fee: "رسوم تأسيس", other: "أخرى", reversal: "عكس" };

export const LEAD_STATUS: Labeled = {
  new: { label: "جديد", tone: "info" },
  contacted: { label: "تم التواصل", tone: "secondary" },
  qualified: { label: "مؤهل", tone: "default" },
  proposal: { label: "عرض سعر", tone: "warning" },
  converted: { label: "تحوّل لمشروع", tone: "success" },
  lost: { label: "خسارة", tone: "destructive" },
};
export const LEAD_SOURCE: Record<string, string> = {
  website: "الموقع", custom_request: "طلب نظام مخصص", service_page: "صفحة خدمة", referral: "إحالة", field: "ميداني",
  whatsapp: "واتساب", phone: "اتصال", social: "سوشال ميديا", other: "أخرى",
};

export const APP_STATUS: Labeled = {
  new: { label: "جديد", tone: "info" },
  reviewing: { label: "قيد المراجعة", tone: "secondary" },
  interview: { label: "مقابلة", tone: "warning" },
  accepted: { label: "مقبول", tone: "success" },
  rejected: { label: "مرفوض", tone: "destructive" },
  converted: { label: "تم إنشاء حساب", tone: "success" },
};

export const COMMISSION_STATUS: Labeled = {
  pending: { label: "معلّقة", tone: "warning" },
  approved: { label: "معتمدة", tone: "info" },
  paid: { label: "مصروفة", tone: "success" },
  cancelled: { label: "ملغاة", tone: "secondary" },
};
export const COMMISSION_KIND: Record<string, string> = { first_sale: "بيع أول", renewal: "تجديد", adjustment: "تسوية", reversal: "عكس" };

export const EXPENSE_CATEGORY: Record<string, string> = {
  salaries: "رواتب", rent: "إيجار", marketing: "تسويق", operations: "تشغيل", hosting: "استضافة وسيرفرات",
  transport: "نقل", equipment: "معدات", taxes: "ضرائب ورسوم", other: "أخرى",
};

export const TICKET_STATUS: Labeled = {
  open: { label: "مفتوح", tone: "info" },
  in_progress: { label: "قيد المعالجة", tone: "warning" },
  waiting_customer: { label: "بانتظار ردك", tone: "default" },
  resolved: { label: "تم الحل", tone: "success" },
  closed: { label: "مغلق", tone: "secondary" },
};
export const TICKET_TYPE: Record<string, string> = {
  support: "دعم فني", change_request: "طلب تعديل", renewal_request: "طلب تجديد", billing: "الفواتير والدفع", other: "أخرى",
};
export const TICKET_PRIORITY: Labeled = {
  low: { label: "منخفضة", tone: "secondary" }, normal: { label: "عادية", tone: "outline" },
  high: { label: "عالية", tone: "warning" }, urgent: { label: "عاجلة", tone: "destructive" },
};

export const PROMOTER_STATUS: Labeled = {
  active: { label: "نشط", tone: "success" }, suspended: { label: "موقوف", tone: "warning" }, terminated: { label: "منتهي الخدمة", tone: "secondary" },
};

export const PRODUCT_STATUS: Labeled = {
  active: { label: "منشور", tone: "success" }, paused: { label: "متوقف مؤقتاً", tone: "warning" }, archived: { label: "مؤرشف", tone: "secondary" },
};

export const COMM_CHANNEL: Record<string, string> = { visit: "زيارة", call: "اتصال", whatsapp: "واتساب", meeting: "اجتماع", email: "بريد", note: "ملاحظة" };

export function labelOf(map: Labeled, key: string | null | undefined) {
  return (key && map[key]) || { label: key ?? "—", tone: "secondary" as Tone };
}
