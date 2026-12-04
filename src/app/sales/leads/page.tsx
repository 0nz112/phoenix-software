import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LEAD_STATUS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export default async function SalesLeads() {
  const me = await requireRole(["sales_rep", "sales_manager"]);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; full_name: string; phone: string; business_name: string | null; requested_service: string | null; governorate: string | null; city: string | null; description: string | null; status: string; created_at: Date }>(
    "select id, full_name, phone, business_name, requested_service, governorate, city, description, status, created_at from leads where assigned_to = $1 and deleted_at is null order by created_at desc limit 200", [me.id]));
  return (
    <>
      <PageHeader title="طلبات مُسندة إليّ" description="طلبات من الموقع أسندتها لك الإدارة للتواصل والزيارة." />
      {rows.length === 0 ? <EmptyState title="لا توجد طلبات مسندة" /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="rounded-[var(--radius-xl)] border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">{r.full_name}</p><p className="text-xs text-muted-foreground">{r.business_name} · {[r.governorate, r.city].filter(Boolean).join(" — ")}</p></div>
                <StatusBadge map={LEAD_STATUS} value={r.status} />
              </div>
              <p className="mt-2 text-sm">{r.requested_service}</p>
              {r.description ? <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{r.description}</p> : null}
              <div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">{formatDate(r.created_at)}</span>
                <WaButton phone={r.phone} text={`مرحباً ${r.full_name}، معك ${me.full_name} من فريق Phoenix بخصوص طلبك.`} /></div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
