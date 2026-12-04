import "server-only";
import type { Db } from "@/lib/db/core";

export type ProjectRow = {
  id: string; code: string; status: string; business: string; owner: string; phone: string; product: string; plan: string | null;
  promoter: string | null; governorate: string | null; agreed_price: string | null; created_at: Date; total: number;
};

export async function listProjects(q: Db, f: { q?: string; status?: string; product?: string; promoter?: string; limit: number; offset: number }) {
  return q.query<ProjectRow>(
    `select pr.id, pr.code, pr.status, b.name as business, c.full_name as owner, c.phone, pd.name as product, pl.name as plan,
            u.full_name as promoter, b.governorate, pr.agreed_price, pr.created_at, count(*) over()::int as total
       from projects pr
       join businesses b on b.id = pr.business_id join customers c on c.id = pr.customer_id join products pd on pd.id = pr.product_id
       left join product_plans pl on pl.id = pr.plan_id left join users u on u.id = pr.promoter_id
      where pr.deleted_at is null
        and ($1::text is null or b.name ilike '%'||$1||'%' or c.full_name ilike '%'||$1||'%' or c.phone ilike '%'||$1||'%' or pr.code ilike '%'||$1||'%')
        and ($2::text is null or pr.status::text = $2 or ($2 = 'presale' and pr.status in ('lead_new','visited','interested','awaiting_agreement','agreed')))
        and ($3::uuid is null or pr.product_id = $3) and ($4::uuid is null or pr.promoter_id = $4)
      order by pr.updated_at desc limit $5 offset $6`,
    [f.q || null, f.status || null, f.product || null, f.promoter || null, f.limit, f.offset],
  );
}

export type ProjectDetail = {
  id: string; code: string; status: string; agreed_price: string | null; currency: string; billing_cycle: string; proposed_start_date: string | null; proposed_end_date: string | null;
  notes: string | null; created_at: Date; approved_at: Date | null; plan_id: string | null; product_id: string; promoter_id: string | null; lead_id: string | null;
  business: string; activity_type: string | null; governorate: string | null; city: string | null; address: string | null;
  customer_id: string; owner: string; phone: string; whatsapp: string | null; product: string; plan: string | null; promoter: string | null; creator: string | null;
  sub_id: string | null; sub_code: string | null; sub_status: string | null; sub_display: string | null; sub_end: string | null; sub_price: string | null;
};

export async function getProject(q: Db, id: string) {
  const p = await q.one<ProjectDetail>(
    `select pr.id, pr.code, pr.status, pr.agreed_price, pr.currency, pr.billing_cycle, pr.proposed_start_date, pr.proposed_end_date, pr.notes, pr.created_at, pr.approved_at,
            pr.plan_id, pr.product_id, pr.promoter_id, pr.lead_id,
            b.name as business, b.activity_type, b.governorate, b.city, b.address, c.id as customer_id, c.full_name as owner, c.phone, c.whatsapp,
            pd.name as product, pl.name as plan, u.full_name as promoter, cr.full_name as creator,
            s.id as sub_id, s.code as sub_code, s.status as sub_status, s.display_status as sub_display, s.end_date as sub_end, s.price as sub_price
       from projects pr join businesses b on b.id = pr.business_id join customers c on c.id = pr.customer_id join products pd on pd.id = pr.product_id
       left join product_plans pl on pl.id = pr.plan_id left join users u on u.id = pr.promoter_id left join users cr on cr.id = pr.created_by
       left join subscriptions_overview s on s.project_id = pr.id
      where pr.id = $1 and pr.deleted_at is null`, [id]);
  if (!p) return null;
  const comms = await q.query<{ id: string; channel: string; summary: string; occurred_at: Date; next_follow_up_at: Date | null; author: string }>(
    `select pc.id, pc.channel, pc.summary, pc.occurred_at, pc.next_follow_up_at, u.full_name as author
       from project_communications pc join users u on u.id = pc.author_id where pc.project_id = $1 order by pc.occurred_at desc`, [id]);
  const plans = await q.query<{ id: string; name: string; monthly_price: string | null; yearly_price: string | null }>(
    "select id, name, monthly_price, yearly_price from product_plans where product_id = $1 and is_active order by sort_order", [p.product_id]);
  return { p, comms, plans };
}
