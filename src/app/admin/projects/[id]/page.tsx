import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getPermissions, requirePermission } from "@/lib/auth/dal";
import { getProject } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ProjectView } from "@/components/projects/project-view";
import { DialogForm } from "@/components/admin/dialog-form";
import { ActionButton } from "@/components/admin/action-button";
import { SelectField, TextField } from "@/components/admin/fields";
import { WaButton } from "@/components/admin/wa-button";
import { Button } from "@/components/ui/button";
import { approveProjectAction, archiveProjectAction, reassignProjectAction } from "@/app/actions/projects";
import { CYCLE, PRE_SALE } from "@/lib/labels";
import { todayIso } from "@/lib/utils";

export default async function AdminProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("projects.manage");
  const perms = await getPermissions(me.id);
  const data = await db.asUser(me.id, async (q) => {
    const d = await getProject(q, id);
    if (!d) return null;
    const promoters = await q.query<{ id: string; full_name: string }>("select p.id, u.full_name from promoters p join users u on u.id = p.id where p.status = 'active' order by u.full_name");
    return { ...d, promoters };
  });
  if (!data) notFound();
  const { p, promoters } = data;
  const presale = (PRE_SALE as readonly string[]).includes(p.status);
  return (
    <>
      <PageHeader title={p.business} description={`${p.code} · ${p.owner}`}
        actions={<>
          <WaButton phone={p.whatsapp ?? p.phone} text={`مرحباً ${p.owner}، معك فريق Phoenix بخصوص مشروع ${p.business}.`} />
          <Button asChild size="sm" variant="outline"><Link href={`/admin/customers/${p.customer_id}`}>ملف العميل</Link></Button>
          {presale ? (
            <>
              <DialogForm trigger="تغيير المروج" title="تغيير المروج المسؤول" action={reassignProjectAction}>
                <input type="hidden" name="id" value={p.id} />
                <SelectField name="promoter_id" label="المروج" placeholder="بدون" defaultValue={p.promoter_id ?? ""} options={promoters.map((x) => ({ value: x.id, label: x.full_name }))} className="sm:col-span-2" />
              </DialogForm>
              <ActionButton action={archiveProjectAction} fields={{ id: p.id }} variant="destructive" confirm="سيتم إخفاء المشروع من القوائم. لا يمكن أرشفة مشروع له اشتراك.">أرشفة</ActionButton>
              {perms.has("subscriptions.manage") ? (
                <DialogForm trigger="اعتماد وإنشاء اشتراك" triggerProps={{ variant: "fire" }} title="اعتماد المشروع" wide
                  description="يُنشأ اشتراك بانتظار الدفع وفاتورة أولى. يتفعّل الاشتراك وتُحتسب عمولة المروج عند تسجيل الدفعة."
                  action={approveProjectAction} submitLabel="اعتماد">
                  <input type="hidden" name="id" value={p.id} />
                  <TextField name="start_date" label="تاريخ بداية الاشتراك" type="date" required defaultValue={p.proposed_start_date ?? todayIso()} />
                  <SelectField name="billing_cycle" label="دورة الاشتراك" options={CYCLE} defaultValue={p.billing_cycle} />
                  <TextField name="price" label="سعر الدورة (د.ع)" inputMode="decimal" dir="ltr" defaultValue={p.agreed_price ? String(Number(p.agreed_price)) : ""} hint="فارغ = السعر المتفق أو سعر الباقة" className="sm:col-span-2" />
                </DialogForm>
              ) : null}
            </>
          ) : null}
        </>} />
      <ProjectView data={data} subscriptionHref={p.sub_id ? `/admin/subscriptions/${p.sub_id}` : undefined} />
    </>
  );
}
