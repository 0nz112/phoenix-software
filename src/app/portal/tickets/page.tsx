import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";

export default async function PortalTickets() {
  const me = await requireRole(["customer"]);
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; number: string; type: string; subject: string; status: string; updated_at: Date; replies: number }>(
    "select t.id, t.number, t.type, t.subject, t.status, t.updated_at, (select count(*)::int from ticket_messages m where m.ticket_id = t.id) as replies from support_tickets t order by t.updated_at desc"));
  return (
    <>
      <PageHeader title="طلبات الدعم" description="تابع طلبات الدعم الفني والتعديل والتجديد."
        actions={<Button asChild variant="fire" size="sm"><Link href="/portal/tickets/new"><Plus /> طلب جديد</Link></Button>} />
      {rows.length === 0 ? <EmptyState title="لا توجد طلبات" description="إذا واجهتك مشكلة أو تحتاج تعديلاً على نظامك، أرسل طلباً وسنرد عليك هنا." /> : (
        <ul className="grid gap-3">
          {rows.map((t) => (
            <li key={t.id}><Link href={`/portal/tickets/${t.id}`} className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-border bg-card p-4 hover:border-primary/40">
              <span><span className="font-semibold">{t.subject}</span><span className="block text-xs text-muted-foreground">{t.number} · {TICKET_TYPE[t.type]} · {formatDateTime(t.updated_at)} · {t.replies} رد</span></span>
              <StatusBadge map={TICKET_STATUS} value={t.status} />
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
