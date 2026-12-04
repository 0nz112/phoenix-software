import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { DetailList, Section } from "@/components/admin/detail";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { SubmitButton } from "@/components/auth/submit-button";
import { addCommunicationAction, updateProjectPipelineAction } from "@/app/actions/projects";
import { COMM_CHANNEL, CYCLE, PRE_SALE, PROJECT_STATUS, SUB_STATUS } from "@/lib/labels";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import type { getProject } from "@/lib/projects";

type Data = NonNullable<Awaited<ReturnType<typeof getProject>>>;

/** Project body shared by the admin and sales areas. Actions are still authorised on the server. */
export function ProjectView({ data, subscriptionHref }: { data: Data; subscriptionHref?: string }) {
  const { p, comms, plans } = data;
  const editable = (PRE_SALE as readonly string[]).includes(p.status);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="grid content-start gap-6">
        <Section title="بيانات المشروع">
          <DetailList items={[
            ["الحالة", <StatusBadge key="s" map={PROJECT_STATUS} value={p.status} />],
            ["المنتج", p.product], ["الباقة", p.plan ?? "سعر مخصص"],
            ["صاحب المشروع", p.owner], ["الهاتف", <span key="ph" dir="ltr">{p.phone}</span>],
            ["النشاط", p.activity_type], ["الموقع", [p.governorate, p.city, p.address].filter(Boolean).join(" — ") || "—"],
            ["السعر المتفق", p.agreed_price ? `${formatMoney(p.agreed_price)} / ${CYCLE[p.billing_cycle]}` : "سعر الباقة"],
            ["البداية / النهاية المقترحة", `${formatDate(p.proposed_start_date)} ← ${formatDate(p.proposed_end_date)}`],
            ["المروج", p.promoter ?? "مبيعات مباشرة"], ["أُنشئ بواسطة", `${p.creator ?? "—"} · ${formatDate(p.created_at)}`],
          ]} />
          {p.notes ? <p className="mt-4 whitespace-pre-line rounded-[var(--radius-md)] bg-muted/50 p-3 text-sm">{p.notes}</p> : null}
        </Section>
        {p.sub_id ? (
          <Section title="الاشتراك">
            <DetailList items={[
              ["رقم الاشتراك", subscriptionHref ? <Link key="l" className="text-primary hover:underline" href={subscriptionHref}>{p.sub_code}</Link> : p.sub_code],
              ["الحالة", <StatusBadge key="s" map={SUB_STATUS} value={p.sub_display} />],
              ["السعر", formatMoney(p.sub_price)], ["ينتهي في", formatDate(p.sub_end)],
            ]} />
          </Section>
        ) : null}
        <Section title="سجل التواصل والمتابعة">
          <ActionForm action={addCommunicationAction} resetOnSuccess className="sm:grid-cols-2">
            <input type="hidden" name="project_id" value={p.id} />
            <SelectField name="channel" label="نوع التواصل" options={COMM_CHANNEL} defaultValue="visit" />
            <TextField name="next_follow_up_at" label="موعد المتابعة القادم" type="datetime-local" />
            <TextAreaField name="summary" label="الملخص" rows={2} required className="sm:col-span-2" />
            <div><SubmitButton variant="secondary">تسجيل</SubmitButton></div>
          </ActionForm>
          <ol className="mt-5 grid gap-3 border-s-2 border-border ps-4">
            {comms.length === 0 ? <li className="text-sm text-muted-foreground">لا يوجد تواصل مسجل بعد.</li> : comms.map((c) => (
              <li key={c.id} className="text-sm">
                <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{COMM_CHANNEL[c.channel]}</span> · {c.author} · {formatDateTime(c.occurred_at)}</p>
                <p className="mt-1 whitespace-pre-line">{c.summary}</p>
                {c.next_follow_up_at ? <p className="mt-1 text-xs text-primary">متابعة قادمة: {formatDateTime(c.next_follow_up_at)}</p> : null}
              </li>
            ))}
          </ol>
        </Section>
      </div>
      <Section title={editable ? "تحديث المرحلة والاتفاق" : "المشروع معتمد"} className="order-first lg:order-none">
        {editable ? (
          <ActionForm action={updateProjectPipelineAction}>
            <input type="hidden" name="id" value={p.id} />
            <SelectField name="status" label="المرحلة" defaultValue={p.status} options={Object.fromEntries(PRE_SALE.map((s) => [s, PROJECT_STATUS[s].label]))} />
            <SelectField name="plan_id" label="الباقة" placeholder="سعر مخصص" defaultValue={p.plan_id ?? ""}
              options={plans.map((pl) => ({ value: pl.id, label: `${pl.name}${pl.monthly_price ? ` — ${formatMoney(pl.monthly_price)}/شهر` : ""}` }))} />
            <SelectField name="billing_cycle" label="دورة الاشتراك" defaultValue={p.billing_cycle} options={CYCLE} />
            <TextField name="agreed_price" label="السعر المتفق لكل دورة (د.ع)" inputMode="decimal" dir="ltr" defaultValue={p.agreed_price ? String(Number(p.agreed_price)) : ""} />
            <TextField name="start_date" label="البداية المقترحة" type="date" defaultValue={p.proposed_start_date ?? ""} />
            <TextField name="end_date" label="النهاية المقترحة" type="date" defaultValue={p.proposed_end_date ?? ""} />
            <TextAreaField name="notes" label="ملاحظات" rows={3} defaultValue={p.notes ?? ""} />
            <SubmitButton variant="fire">حفظ</SubmitButton>
            <p className="text-xs text-muted-foreground">عند «تم الاتفاق» تراجع الإدارة المشروع وتعتمده. تفعيل الاشتراك يتم بعد تسجيل الدفعة فقط.</p>
          </ActionForm>
        ) : (
          <p className="text-sm text-muted-foreground">تم اعتماد هذا المشروع{p.approved_at ? ` في ${formatDate(p.approved_at)}` : ""}. أي تعديل على السعر أو الاشتراك يتم من صفحة الاشتراك بواسطة الإدارة.</p>
        )}
      </Section>
    </div>
  );
}
