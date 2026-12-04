import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { getTicket } from "@/lib/tickets";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { CheckField, SelectField, TextAreaField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { TicketThread } from "@/components/tickets/thread";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { replyTicketAction, updateTicketAction } from "@/app/actions/tickets";
import { TICKET_PRIORITY, TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";

export default async function AdminTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("tickets.manage");
  const data = await db.asUser(me.id, async (q) => {
    const d = await getTicket(q, id);
    if (!d) return null;
    return { ...d, staff: await q.query<{ id: string; full_name: string }>("select id, full_name from users where is_active and role in ('super_admin','admin','sales_manager') order by full_name") };
  });
  if (!data) notFound();
  const { t, messages, staff } = data;
  const statusOpts = Object.fromEntries(Object.entries(TICKET_STATUS).map(([k, v]) => [k, v.label]));
  return (
    <>
      <PageHeader title={t.subject} description={`${t.number} · ${TICKET_TYPE[t.type]} · ${formatDateTime(t.created_at)}`}
        actions={<>
          <WaButton phone={t.whatsapp ?? t.phone} text={`مرحباً ${t.customer}، بخصوص طلبك ${t.number} لدى فريق Phoenix:`} />
          {t.subscription_id ? <Button asChild size="sm" variant="outline"><Link href={`/admin/subscriptions/${t.subscription_id}`}>الاشتراك {t.sub_code}</Link></Button> : null}
          <StatusBadge map={TICKET_STATUS} value={t.status} />
        </>} />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Section title="المحادثة">
          <TicketThread description={t.description} opener={t.opener} openedAt={t.created_at} messages={messages} viewerIsStaff />
          <ActionForm action={replyTicketAction} resetOnSuccess className="mt-6 sm:grid-cols-2">
            <input type="hidden" name="ticket_id" value={t.id} />
            <TextAreaField name="body" label="الرد" required rows={3} className="sm:col-span-2" />
            <SelectField name="status" label="تغيير الحالة مع الرد" placeholder="بدون تغيير" options={statusOpts} defaultValue={t.status === "open" ? "waiting_customer" : ""} />
            <div className="self-end"><CheckField name="is_internal" label="ملاحظة داخلية (لا يراها العميل)" /></div>
            <div><SubmitButton variant="fire">إرسال</SubmitButton></div>
          </ActionForm>
        </Section>
        <Section title="إدارة الطلب">
          <DetailList className="mb-4 sm:grid-cols-1" items={[["العميل", <Link key="c" className="text-primary hover:underline" href={`/admin/customers/${t.customer_id}`}>{t.customer}</Link>], ["الهاتف", <span key="p" dir="ltr">{t.phone}</span>], ["المشروع", t.business]]} />
          <ActionForm key={`${t.status}-${t.priority}-${t.assigned_to}`} action={updateTicketAction}>
            <input type="hidden" name="id" value={t.id} />
            <SelectField name="status" label="الحالة" options={statusOpts} defaultValue={t.status} />
            <SelectField name="priority" label="الأهمية" options={Object.fromEntries(Object.entries(TICKET_PRIORITY).map(([k, v]) => [k, v.label]))} defaultValue={t.priority} />
            <SelectField name="assigned_to" label="المسؤول" placeholder="غير محدد" options={staff.map((s) => ({ value: s.id, label: s.full_name }))} defaultValue={t.assigned_to ?? ""} />
            <SubmitButton variant="secondary">حفظ</SubmitButton>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
