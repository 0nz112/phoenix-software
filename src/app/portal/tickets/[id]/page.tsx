import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { getTicket } from "@/lib/tickets";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ActionForm } from "@/components/admin/action-form";
import { TextAreaField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { TicketThread } from "@/components/tickets/thread";
import { SubmitButton } from "@/components/auth/submit-button";
import { replyTicketAction } from "@/app/actions/tickets";
import { TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";

export default async function PortalTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireRole(["customer"]);
  const data = await db.asUser(me.id, (q) => getTicket(q, id));
  if (!data) notFound();
  const { t, messages } = data;
  const closed = t.status === "closed";
  return (
    <>
      <PageHeader title={t.subject} description={`${t.number} · ${TICKET_TYPE[t.type]}${t.business ? ` · ${t.business}` : ""}`} actions={<StatusBadge map={TICKET_STATUS} value={t.status} />} />
      <div className="max-w-3xl">
        <TicketThread description={t.description} opener={t.opener} openedAt={t.created_at} messages={messages} viewerIsStaff={false} />
        {closed ? <p className="mt-6 text-sm text-muted-foreground">تم إغلاق هذا الطلب. لأي مشكلة جديدة أنشئ طلباً جديداً.</p> : (
          <ActionForm action={replyTicketAction} resetOnSuccess className="mt-6">
            <input type="hidden" name="ticket_id" value={t.id} />
            <TextAreaField name="body" label="أضف رداً" required rows={3} />
            <div><SubmitButton variant="fire">إرسال</SubmitButton></div>
          </ActionForm>
        )}
      </div>
    </>
  );
}
