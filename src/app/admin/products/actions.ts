"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formObject, toActionError, zBool, zodToState, zOpt, zOptMoney, type ActionState } from "@/lib/actions";

const lines = (v: unknown) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 40);

const productSchema = z.object({
  name: z.string().trim().min(2, "اكتب اسم المنتج").max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,80}$/, "الرابط: أحرف إنجليزية صغيرة وأرقام وشرطات فقط"),
  tagline: zOpt(200),
  description: zOpt(4000),
  category: z.string().trim().min(2).max(40),
  icon: zOpt(40),
  video_url: zOpt(500).refine((v) => !v || /^https:\/\//.test(v), "رابط الفيديو يجب أن يبدأ بـ https://"),
  operating_cost: zOptMoney,
  status: z.enum(["active", "paused", "archived"]),
  is_featured: zBool,
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  features: z.any().transform(lines),
});

export async function saveProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("products.manage");
  const id = (fd.get("id") as string) || null;
  const parsed = productSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  const vals = [d.name, d.slug, d.tagline, d.description, d.category, d.icon, d.video_url, d.operating_cost ?? 0, d.status, d.is_featured, d.sort_order, JSON.stringify(d.features)];
  let newId: string | undefined;
  try {
    const row = await db.asUser(me.id, (q) =>
      id
        ? q.one<{ id: string }>(
            `update products set name=$1, slug=$2, tagline=$3, description=$4, category=$5, icon=$6, video_url=$7, operating_cost=$8,
                    status=$9, is_featured=$10, sort_order=$11, features=$12::jsonb where id=$13 returning id`, [...vals, id])
        : q.one<{ id: string }>(
            `insert into products (name, slug, tagline, description, category, icon, video_url, operating_cost, status, is_featured, sort_order, features)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) returning id`, vals),
    );
    revalidatePath("/admin/products"); revalidatePath("/"); revalidatePath("/services");
    if (id) return { ok: true, message: "تم حفظ المنتج", id: row?.id };
    newId = row?.id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/admin/products/${newId}`);
}

const planSchema = z.object({
  product_id: z.string().uuid(),
  name: z.string().trim().min(2, "اكتب اسم الباقة").max(120),
  description: zOpt(1000),
  monthly_price: zOptMoney,
  yearly_price: zOptMoney,
  setup_fee: zOptMoney,
  duration_months: z.coerce.number().int().min(1).max(60).default(1),
  is_active: zBool,
  is_featured: zBool,
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  features: z.any().transform(lines),
  extras: z.any().transform(lines),
});

export async function savePlanAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("products.manage");
  const id = (fd.get("id") as string) || null;
  const parsed = planSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (d.monthly_price == null && d.yearly_price == null) return { error: "حدد السعر الشهري أو السنوي على الأقل.", fieldErrors: { monthly_price: "مطلوب أحدهما" } };
  const vals = [d.name, d.description, d.monthly_price, d.yearly_price, d.setup_fee ?? 0, d.duration_months, d.is_active, d.is_featured, d.sort_order, JSON.stringify(d.features), JSON.stringify(d.extras)];
  try {
    await db.asUser(me.id, (q) =>
      id
        ? q.query(`update product_plans set name=$1, description=$2, monthly_price=$3, yearly_price=$4, setup_fee=$5, duration_months=$6,
                     is_active=$7, is_featured=$8, sort_order=$9, features=$10::jsonb, extras=$11::jsonb where id=$12 and product_id=$13`, [...vals, id, d.product_id])
        : q.query(`insert into product_plans (name, description, monthly_price, yearly_price, setup_fee, duration_months, is_active, is_featured, sort_order, features, extras, product_id)
                   values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12)`, [...vals, d.product_id]),
    );
    revalidatePath(`/admin/products/${d.product_id}`); revalidatePath("/pricing");
    return { ok: true, message: id ? "تم حفظ الباقة" : "تمت إضافة الباقة" };
  } catch (e) {
    return toActionError(e);
  }
}
