import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";

export type Service = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category: string;
  icon: string | null;
  features: string[];
  video_url: string | null;
  is_featured: boolean;
};

export type Plan = {
  id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  name: string;
  description: string | null;
  monthly_price: string | null;
  yearly_price: string | null;
  setup_fee: string;
  currency: string;
  duration_months: number;
  features: string[];
  extras: string[];
  is_featured: boolean;
};

export type PublicSettings = {
  company_name: string;
  contact: { phone?: string; whatsapp?: string; email?: string; address?: string };
  social_links: Record<string, string>;
};

const SERVICE_COLS = "id, slug, name, tagline, description, category, icon, features, video_url, is_featured";

/** Public catalogue — read through the restricted role (RLS shows active items only). */
export async function getServices(): Promise<Service[]> {
  await connection();
  return db.asPublic((q) => q.query<Service>(`select ${SERVICE_COLS} from products order by sort_order, name`));
}

export async function getService(slug: string): Promise<Service | null> {
  await connection();
  return db.asPublic((q) => q.one<Service>(`select ${SERVICE_COLS} from products where slug = $1`, [slug]));
}

export async function getPlans(productId?: string): Promise<Plan[]> {
  await connection();
  return db.asPublic((q) =>
    q.query<Plan>(
      `select pl.id, pl.product_id, p.name as product_name, p.slug as product_slug, pl.name, pl.description,
              pl.monthly_price, pl.yearly_price, pl.setup_fee, pl.currency, pl.duration_months, pl.features, pl.extras, pl.is_featured
         from product_plans pl join products p on p.id = pl.product_id
        where ($1::uuid is null or pl.product_id = $1)
        order by p.sort_order, pl.sort_order, pl.monthly_price nulls last`,
      [productId ?? null],
    ),
  );
}

export async function getPublicSettings(): Promise<PublicSettings> {
  await connection();
  const row = await db.asPublic((q) =>
    q.one<PublicSettings>("select company_name, contact, social_links from company_settings where id = 1"),
  );
  return row ?? { company_name: "PHOENIX", contact: {}, social_links: {} };
}

/** wa.me link from an Iraqi number such as 0770 123 4567 → 9647701234567 */
export function whatsappLink(phone: string | undefined, text?: string) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "964" + digits.slice(1);
  if (!digits.startsWith("964") && digits.length === 10) digits = "964" + digits;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
