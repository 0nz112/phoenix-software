import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, getPermissions } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { GOVERNORATES } from "@/lib/site/constants";
import { INVOICE_STATUS, PROJECT_STATUS, SUB_STATUS } from "@/lib/labels";
import { formatDate, formatMoney } from "@/lib/utils";
import { createPortalAccountAction, updateCustomerAction } from "../actions";

type C = { id: string; code: string; full_name: string; phone: string; whatsapp: string | null; email: string | null; governorate: string | null; city: string | null; address: string | null; notes: string | null; user_id: string | null; promoter: string | null; created_at: Date };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("customers.manage");
  const perms = await getPermissions(me.id);
  const data = await db.asUser(me.id, async (q) => {
    const c = await q.one<C>("select c.*, u.full_name as promoter from customers c left join users u on u.id = c.promoter_id where c.id = $1 and c.deleted_at is null", [id]);
    if (!c) return null;
    return {
      c,
      projects: await q.query<{ id: string; code: string; business: string; product: string; status: string }>(
        "select pr.id, pr.code, b.name as business, p.name as product, pr.status from projects pr join businesses b on b.id = pr.business_id join products p on p.id = pr.product_id where pr.customer_id = $1 and pr.deleted_at is null order by pr.created_at desc", [id]),
      subs: await q.query<{ id: string; code: string; business: string; product: string; display_status: string; end_date: string; price: string }>(
        "select s.id, s.code, b.name as business, p.name as product, s.display_status, s.end_date, s.price from subscriptions_overview s join businesses b on b.id = s.business_id join products p on p.id = s.product_id where s.customer_id = $1 order by s.end_date desc", [id]),
      invoices: perms.has("finance.view") ? await q.query<{ id: string; number: string; amount: string; status: string; due_date: string }>(
        "select id, number, amount, status, due_date from invoices where customer_id = $1 order by issued_at desc limit 20", [id]) : [],
    };
  });
  if (!data) notFound();
  const { c, projects, subs, invoices } = data;
  return (
    <>
      <PageHeader title={c.full_name} description={`${c.code} · منذ ${formatDate(c.created_at)}${c.promoter ? ` · المروج: ${c.promoter}` : ""}`}
        actions={<>
          <WaButton phone={c.whatsapp ?? c.phone} text={`مرحباً ${c.full_name}، معك فريق Phoenix.`} />
          {c.user_id ? <Badge variant="success">لديه حساب في بوابة العملاء</Badge> : perms.has("users.manage") ? (
            <DialogForm trigger="إنشاء حساب بوابة العميل" triggerProps={{ variant: "fire" }} title="حساب بوابة العميل" description="يستطيع العميل متابعة اشتراكاته وفواتيره وطلب التجديد والدعم." action={createPortalAccountAction} submitLabel="إنشاء">
              <input type="hidden" name="customer_id" value={c.id} />
              <TextField name="username" label="اسم المستخدم" required dir="ltr" defaultValue={`c${c.phone.replace(/\D/g, "").slice(-8)}`} />
              <TextField name="email" label="البريد (اختياري)" type="email" dir="ltr" defaultValue={c.email ?? ""} />
            </DialogForm>
          ) : null}
        </>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Section title="بيانات العميل">
          <ActionForm action={updateCustomerAction} className="sm:grid-cols-2">
            <input type="hidden" name="id" value={c.id} />
            <TextField name="full_name" label="الاسم" required defaultValue={c.full_name} />
            <TextField name="phone" label="الهاتف" required dir="ltr" defaultValue={c.phone} />
            <TextField name="whatsapp" label="واتساب" dir="ltr" defaultValue={c.whatsapp ?? ""} />
            <TextField name="email" label="البريد" type="email" dir="ltr" defaultValue={c.email ?? ""} />
            <SelectField name="governorate" label="المحافظة" placeholder="—" options={GOVERNORATES.map((g) => ({ value: g, label: g }))} defaultValue={c.governorate ?? ""} />
            <TextField name="city" label="المنطقة" defaultValue={c.city ?? ""} />
            <TextField name="address" label="العنوان" defaultValue={c.address ?? ""} className="sm:col-span-2" />
            <TextAreaField name="notes" label="ملاحظات" rows={2} defaultValue={c.notes ?? ""} className="sm:col-span-2" />
            <div><SubmitButton variant="fire">حفظ</SubmitButton></div>
          </ActionForm>
        </Section>
        <div className="grid content-start gap-6">
          <Section title="الاشتراكات">
            {subs.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد اشتراكات.</p> : (
              <Table><THead><TR><TH>الاشتراك</TH><TH>السعر</TH><TH>ينتهي</TH><TH>الحالة</TH></TR></THead><TBody>
                {subs.map((s) => <TR key={s.id}><TD><Link className="font-semibold hover:text-primary" href={`/admin/subscriptions/${s.id}`}>{s.business}</Link><span className="block text-xs text-muted-foreground">{s.code} · {s.product}</span></TD>
                  <TD className="whitespace-nowrap text-sm">{formatMoney(s.price)}</TD><TD className="text-xs">{formatDate(s.end_date)}</TD><TD><StatusBadge map={SUB_STATUS} value={s.display_status} /></TD></TR>)}
              </TBody></Table>
            )}
          </Section>
          <Section title="المشاريع">
            {projects.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد مشاريع.</p> : (
              <ul className="grid gap-2">{projects.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border p-3 text-sm">
                  <Link href={`/admin/projects/${p.id}`} className="font-semibold hover:text-primary">{p.business} <span className="text-xs font-normal text-muted-foreground">· {p.product}</span></Link>
                  <StatusBadge map={PROJECT_STATUS} value={p.status} />
                </li>))}</ul>
            )}
          </Section>
          {invoices.length ? (
            <Section title="الفواتير">
              <Table><THead><TR><TH>الرقم</TH><TH>المبلغ</TH><TH>الاستحقاق</TH><TH>الحالة</TH></TR></THead><TBody>
                {invoices.map((i) => <TR key={i.id}><TD className="text-sm">{i.number}</TD><TD className="whitespace-nowrap text-sm">{formatMoney(i.amount)}</TD><TD className="text-xs">{formatDate(i.due_date)}</TD><TD><StatusBadge map={INVOICE_STATUS} value={i.status} /></TD></TR>)}
              </TBody></Table>
            </Section>
          ) : null}
        </div>
      </div>
    </>
  );
}
