import "server-only";
import type { Db } from "@/lib/db/core";

/** Last 12 months of earned commissions (net, excluding cancelled) for one promoter. */
export async function monthlyEarnings(q: Db, promoterId: string) {
  const rows = await q.query<{ m: string; total: string }>(
    `with months as (select generate_series(date_trunc('month', current_date) - interval '11 months', date_trunc('month', current_date), interval '1 month')::date as m)
     select to_char(months.m, 'YYYY-MM') as m, coalesce(sum(ct.amount), 0) as total
       from months left join commission_transactions ct
         on ct.promoter_id = $1 and ct.status <> 'cancelled' and date_trunc('month', ct.earned_on) = months.m
      group by months.m order by months.m`, [promoterId]);
  const fmt = new Intl.DateTimeFormat("ar-IQ", { month: "short", timeZone: "UTC" });
  return rows.map((r) => ({ label: fmt.format(new Date(r.m + "-01T00:00:00Z")), value: Number(r.total) }));
}
