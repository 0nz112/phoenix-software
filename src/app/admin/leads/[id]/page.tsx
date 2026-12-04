import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { PlanPicker } from "@/components/admin/plan-picker";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { LEAD_SOURCE, LEAD_STATUS } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { addLeadNoteAction, convertLeadAction, updateLeadAction } from "../actions";

type L = { id: string; full_name: string; phone: string; business_name: string | null; activity_type: string | null; governorate: string | null; city: string | null;
  requested_service: string | null; product_id: string | null; description: string | null; budget: string | null; source: string; status: string; assigned_to: string | null; converted_project_id: string | null; created_at: Date };

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("leads.manage");
  const data = await db.asUser(me.id, async (q) => {
    const lead = await q.one<L>("select * from leads where id = $1 and deleted_at is null", [id]);
    if (!lead) return null;
    return {
      lead,
      notes: await q.query<{ id: string; note: string; author: string; created_at: Date; next_follow_up_at: Date | null }>(
        "select n.id, n.note, u.full_name as author, n.created_at, n.next_follow_up_at from lead_notes n join users u on u.id = n.author_id where n.lead_id = $1 order by n.created_at desc", [id]),
      staff: await q.query<{ id: string; full_name: string; role: string }>("select id, full_name, role from users where is_active and role in ('super_admin','admin','sales_manager','sales_rep') order by role, full_name"),
      products: await q.query<{ id: string; name: string }>("select id, name from products where status = 'active' and deleted_at is null order by sort_order, name"),
      plans: await q.query<{ id: string; product_id: string; name: string }>("select id, product_id, name from product_plans where is_active order by sort_order"),
      promoters: await q.query<{ id: string; full_name: string }>("select p.id, u.full_name from promoters p join users u on u.id = p.id where p.status = 'active' order by u.full_name"),
    };
  });
  if (!data) notFound();
  const { lead, notes, staff, products, plans, promoters } = data;
  const guessed = lead.product_id ?? products.find((p) => p.name === lead.requested_service)?.id ?? "";
  return (
    <>
      <PageHeader title={lead.full_name} description={`${lead.business_name ?? ""} · ${formatDateTime(lead.created_at)}`}
        actions={<>
          <WaButton phone={lead.phone} text={`مرحباً ${lead.full_name}، معك فريق Phoenix بخصوص طلبك${lead.requested_service ? ` لـ ${lead.requested_service}` : ""}.`} />
          {lead.converted_project_id ? <Button asChild size="sm" variant="outline"><Link href={`/admin/projects/${lead.converted_project_id}`}>فتح المشروع</Link></Button> : (
            <DialogForm trigger="تحويل إلى مشروع" triggerProps={{ variant: "fire" }} title="تحويل الطلب إلى مشروع" description="سيُنشأ عميل ونشاط تجاري ومشروع بحالة «مهتم» من بيانات الطلب." action={convertLeadAction} submitLabel="تحويل" wide>
              <input type="hidden" name="id" value={lead.id} />
              <PlanPicker products={products} plans={plans} defaultProduct={guessed} />
              <SelectField name="promoter_id" label="المروج المسؤول" placeholder="بدون (مبيعات مباشرة)" options={promoters.map((p) => ({ value: p.id, label: p.full_name }))} className="sm:col-span-2" />
            </DialogForm>
          )}
        </>} />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-6">
          <Section title="تفاصيل الطلب">
            <DetailList items={[
              ["الحالة", <StatusBadge key="s" map={LEAD_STATUS} value={lead.status} />],
              ["الهاتف", <span key="p" dir="ltr">{lead.phone}</span>],
              ["المشروع", lead.business_name], ["نوع النشاط", lead.activity_type],
              ["المحافظة", [lead.governorate, lead.city].filter(Boolean).join(" — ") || "—"],
              ["النظام المطلوب", lead.requested_service], ["الميزانية", lead.budget], ["المصدر", LEAD_SOURCE[lead.source]],
            ]} />
            {lead.description ? <div className="mt-4 text-sm"><p className="text-muted-foreground">الاحتياجات</p><p className="mt-1 whitespace-pre-line">{lead.description}</p></div> : null}
          </Section>
          <Section title="سجل المتابعة">
            <ActionForm action={addLeadNoteAction} resetOnSuccess className="sm:grid-cols-[1fr_auto]">
              <input type="hidden" name="lead_id" value={lead.id} />
              <TextAreaField name="note" label="ملاحظة جديدة" rows={2} required className="sm:col-span-2" />
              <TextField name="next_follow_up_at" label="موعد المتابعة القادم" type="datetime-local" />
              <div className="self-end"><SubmitButton variant="secondary">إضافة</SubmitButton></div>
            </ActionForm>
            <ol className="mt-5 grid gap-3 border-s-2 border-border ps-4">
              {notes.length === 0 ? <li className="text-sm text-muted-foreground">لا توجد ملاحظات بعد.</li> : notes.map((n) => (
                <li key={n.id} className="text-sm">
                  <p className="text-xs text-muted-foreground">{n.author} · {formatDateTime(n.created_at)}</p>
                  <p className="mt-1 whitespace-pre-line">{n.note}</p>
                  {n.next_follow_up_at ? <p className="mt-1 text-xs text-primary">متابعة: {formatDateTime(n.next_follow_up_at)}</p> : null}
                </li>
              ))}
            </ol>
          </Section>
        </div>
        <Section title="الحالة والمسؤول">
          {lead.status === "converted" ? <p className="text-sm text-success">تم تحويل هذا الطلب إلى مشروع.</p> : (
            <ActionForm action={updateLeadAction}>
              <input type="hidden" name="id" value={lead.id} />
              <SelectField name="status" label="الحالة" defaultValue={lead.status} options={{ new: "جديد", contacted: "تم التواصل", qualified: "مؤهل", proposal: "عرض سعر", lost: "خسارة" }} />
              <SelectField name="assigned_to" label="المسؤول عن المتابعة" placeholder="غير محدد" defaultValue={lead.assigned_to ?? ""} options={staff.map((s) => ({ value: s.id, label: s.full_name }))} />
              <SubmitButton variant="fire">حفظ</SubmitButton>
            </ActionForm>
          )}
        </Section>
      </div>
    </>
  );
}
