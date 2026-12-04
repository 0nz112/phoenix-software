import "server-only";
import type { Db } from "@/lib/db/core";
import type { Msg } from "@/components/tickets/thread";

export type TicketRow = { id: string; number: string; type: string; subject: string; description: string; status: string; priority: string; created_at: Date; updated_at: Date;
  customer_id: string; customer: string; phone: string; whatsapp: string | null; business: string | null; subscription_id: string | null; sub_code: string | null; assigned_to: string | null; assignee: string | null; opener: string };

export async function getTicket(q: Db, id: string) {
  const t = await q.one<TicketRow>(
    `select t.id, t.number, t.type, t.subject, t.description, t.status, t.priority, t.created_at, t.updated_at, t.customer_id, c.full_name as customer, c.phone, c.whatsapp,
            b.name as business, t.subscription_id, s.code as sub_code, t.assigned_to, a.full_name as assignee, coalesce(o.full_name, c.full_name) as opener
       from support_tickets t join customers c on c.id = t.customer_id left join subscriptions s on s.id = t.subscription_id left join businesses b on b.id = s.business_id
       left join users a on a.id = t.assigned_to left join users o on o.id = t.created_by where t.id = $1`, [id]);
  if (!t) return null;
  const messages = await q.query<Msg>(
    `select m.id, m.body, m.is_internal, m.created_at, coalesce(u.full_name, 'فريق PHOENIX') as author, coalesce(u.role::text, 'staff') as author_role
       from ticket_messages m left join users u on u.id = m.author_id where m.ticket_id = $1 order by m.created_at`, [id]);
  return { t, messages };
}
