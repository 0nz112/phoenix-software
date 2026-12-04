import { CheckField, SelectField, TextAreaField, TextField } from "./fields";

export const CATEGORIES: Record<string, string> = {
  accounting: "محاسبة", retail: "محلات وتجزئة", pos: "نقاط بيع", inventory: "مخازن", restaurant: "مطاعم", menu: "منيو QR",
  hr: "موارد بشرية", web: "مواقع ومتاجر", booking: "حجوزات", crm: "CRM", saas: "SaaS", custom: "حلول مخصصة",
};
export const ICONS = ["Calculator", "Store", "ScanBarcode", "Boxes", "UtensilsCrossed", "QrCode", "Users", "Globe", "CalendarCheck", "Contact", "Cloud", "Sparkles"];

export type ProductDefaults = Partial<{ name: string; slug: string; tagline: string | null; description: string | null; category: string; icon: string | null; video_url: string | null; operating_cost: string; status: string; is_featured: boolean; sort_order: number; features: string[] }>;

export function ProductFields({ d = {} }: { d?: ProductDefaults }) {
  return (
    <>
      <TextField name="name" label="اسم المنتج" required defaultValue={d.name} />
      <TextField name="slug" label="الرابط (slug)" required dir="ltr" defaultValue={d.slug} hint="مثال: restaurants — يظهر في /services/restaurants" />
      <TextField name="tagline" label="وصف قصير" defaultValue={d.tagline ?? ""} className="sm:col-span-2" />
      <TextAreaField name="description" label="الوصف" rows={4} defaultValue={d.description ?? ""} className="sm:col-span-2" />
      <SelectField name="category" label="التصنيف" options={CATEGORIES} defaultValue={d.category ?? "saas"} />
      <SelectField name="icon" label="الأيقونة" options={ICONS.map((i) => ({ value: i, label: i }))} defaultValue={d.icon ?? "Sparkles"} />
      <TextAreaField name="features" label="المميزات (ميزة في كل سطر)" rows={5} defaultValue={(d.features ?? []).join("\n")} className="sm:col-span-2" />
      <TextField name="video_url" label="رابط فيديو (YouTube / Vimeo)" dir="ltr" defaultValue={d.video_url ?? ""} />
      <TextField name="operating_cost" label="كلفة التشغيل الشهرية (د.ع)" inputMode="decimal" dir="ltr" defaultValue={d.operating_cost ?? "0"} hint="للتقارير الداخلية فقط" />
      <SelectField name="status" label="الحالة" options={{ active: "منشور", paused: "متوقف مؤقتاً", archived: "مؤرشف" }} defaultValue={d.status ?? "active"} />
      <TextField name="sort_order" label="الترتيب" inputMode="numeric" dir="ltr" defaultValue={String(d.sort_order ?? 0)} />
      <div className="sm:col-span-2"><CheckField name="is_featured" label="منتج مميز (يظهر ضمن الأكثر طلباً)" defaultChecked={d.is_featured} /></div>
    </>
  );
}

export type PlanDefaults = Partial<{ id: string; name: string; description: string | null; monthly_price: string | null; yearly_price: string | null; setup_fee: string; duration_months: number; is_active: boolean; is_featured: boolean; sort_order: number; features: string[]; extras: string[] }>;

export function PlanFields({ productId, d = {} }: { productId: string; d?: PlanDefaults }) {
  return (
    <>
      <input type="hidden" name="product_id" value={productId} />
      {d.id ? <input type="hidden" name="id" value={d.id} /> : null}
      <TextField name="name" label="اسم الباقة" required defaultValue={d.name} />
      <TextField name="duration_months" label="مدة الدورة (أشهر)" inputMode="numeric" dir="ltr" defaultValue={String(d.duration_months ?? 1)} />
      <TextField name="monthly_price" label="السعر الشهري (د.ع)" inputMode="decimal" dir="ltr" defaultValue={d.monthly_price ?? ""} />
      <TextField name="yearly_price" label="السعر السنوي (د.ع)" inputMode="decimal" dir="ltr" defaultValue={d.yearly_price ?? ""} />
      <TextField name="setup_fee" label="رسوم التأسيس (د.ع)" inputMode="decimal" dir="ltr" defaultValue={d.setup_fee ?? "0"} />
      <TextField name="sort_order" label="الترتيب" inputMode="numeric" dir="ltr" defaultValue={String(d.sort_order ?? 0)} />
      <TextAreaField name="description" label="وصف الباقة" rows={2} defaultValue={d.description ?? ""} className="sm:col-span-2" />
      <TextAreaField name="features" label="المميزات (سطر لكل ميزة)" rows={4} defaultValue={(d.features ?? []).join("\n")} />
      <TextAreaField name="extras" label="الإضافات الاختيارية (سطر لكل إضافة)" rows={4} defaultValue={(d.extras ?? []).join("\n")} />
      <CheckField name="is_active" label="الباقة متاحة" defaultChecked={d.is_active ?? true} />
      <CheckField name="is_featured" label="الأكثر طلباً" defaultChecked={d.is_featured} />
    </>
  );
}
