import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, getPermissions } from "@/lib/auth/dal";
import { PageHeader, StatCard } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { GOVERNORATES } from "@/lib/site/constants";
import { PROJECT_STATUS } from "@/lib/labels";
import { formatDate, formatMoney, todayIso } from "@/lib/utils";
import { setContractAction, updatePromoterAction } from "../actions";

type P = { id: string; code: string; full_name: string; phone: string | null; whatsapp: string | null; email: string | null; manager_id: string | null; governorate: string | null; city: string | null; status: string; notes: string | null; hire_date: string };
type C = { id: string; first_sale_type: string; first_sale_value: string; renewal_percent: string; renewal_eligible_months: number | null; hold_days: number; effective_from: string; effective_to: string | null; terms: string | null };

export default async function PromoterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("promoters.manage");
  const perms = await getPermissions(me.id);
  const data = await db.asUser(me.id, async (q) => {
    const p = await q.one<P>(`select p.id, p.code, u.full_name, u.phone, u.whatsapp, u.email, p.manager_id, p.governorate, p.city, p.status, p.notes, p.hire_date
                                from promoters p join users u on u.id = p.id where p.id = $1`, [id]);
    if (!p) return null;
    const contracts = await q.query<C>("select id, first_sale_type, first_sale_value, renewal_percent, renewal_eligible_months, hold_days, effective_from, effective_to, terms from promoter_contracts where promoter_id = $1 order by effective_from desc", [id]);
    const summary = (await q.one<{ s: Record<string, string | number> }>("select app.promoter_summary($1) as s", [id]))!.s;
    const projects = await q.query<{ id: string; code: string; business: string; product: string; status: string; created_at: Date }>(
      `select pr.id, pr.code, b.name as business, pd.name as product, pr.status, pr.created_at from projects pr join businesses b on b.id = pr.business_id join products pd on pd.id = pr.product_id
        where pr.promoter_id = $1 and pr.deleted_at is null order by pr.created_at desc limit 20`, [id]);
    const managers = await q.query<{ id: string; full_name: string }>("select id, full_name from users where role = 'sales_manager' and is_active and id <> $1 order by full_name", [id]);
    return { p, contracts, summary, projects, managers };
  });
  if (!data) notFound();
  const { p, contracts, summary, projects, managers } = data;
  const fmtC = (c: C) => `${c.first_sale_type === "percent" ? `${Number(c.first_sale_value)}%` : formatMoney(c.first_sale_value)} بيع أول · ${Number(c.renewal_percent)}% تجديد`;

  return (
    <>
      <PageHeader title={p.full_name} description={`${p.code} · منذ ${formatDate(p.hire_date)}`}
        actions={<><WaButton phone={p.whatsapp ?? p.phone} /><Button asChild size="sm" variant="outline"><Link href={`/admin/users/${p.id}`}>الحساب</Link></Button></>} />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="أرباح هذا الشهر" value={formatMoney(summary.earnings_month)} tone="fire" />
        <StatCard label="بانتظار الاعتماد" value={formatMoney(summary.commission_pending)} />
        <StatCard label="معتمد غير مصروف" value={formatMoney(summary.commission_approved)} tone="warning" />
        <StatCard label="إجمالي المصروف" value={formatMoney(summary.commission_paid)} tone="success" />
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title="عقد العمولة" actions={perms.has("promoters.manage_contracts") ? (
          <DialogForm trigger="نسخة عقد جديدة" triggerProps={{ variant: "fire" }} title="نسخة عقد جديدة" description="العقد السابق يُغلق تلقائياً قبل يوم من بداية الجديد. العمولات السابقة تبقى محسوبة على العقد الذي كان سارياً وقتها." action={setContractAction} wide>
            <input type="hidden" name="promoter_id" value={p.id} />
            <SelectField name="first_sale_type" label="نوع عمولة البيع الأول" options={{ percent: "نسبة %", fixed: "مبلغ ثابت" }} defaultValue={contracts[0]?.first_sale_type} />
            <TextField name="first_sale_value" label="القيمة" required inputMode="decimal" dir="ltr" defaultValue={contracts[0] ? String(Number(contracts[0].first_sale_value)) : ""} />
            <TextField name="renewal_percent" label="نسبة التجديد %" required inputMode="decimal" dir="ltr" defaultValue={contracts[0] ? String(Number(contracts[0].renewal_percent)) : "0"} />
            <TextField name="renewal_eligible_months" label="مدة استحقاق التجديد (أشهر)" inputMode="numeric" dir="ltr" hint="فارغ = دائماً" defaultValue={contracts[0]?.renewal_eligible_months?.toString() ?? ""} />
            <TextField name="hold_days" label="أيام التعليق" inputMode="numeric" dir="ltr" defaultValue={String(contracts[0]?.hold_days ?? 0)} />
            <TextField name="effective_from" label="يسري من" type="date" required defaultValue={todayIso()} min={todayIso()} />
            <TextAreaField name="terms" label="شروط إضافية" rows={2} className="sm:col-span-2" />
          </DialogForm>
        ) : null}>
          {contracts.length === 0 ? <p className="text-sm text-warning">لا يوجد عقد — لن تُحتسب عمولات لهذا المروج حتى يُنشأ عقد.</p> : (
            <ol className="grid gap-2">
              {contracts.map((c) => (
                <li key={c.id} className="rounded-[var(--radius-md)] border border-border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2"><span className="font-semibold">{fmtC(c)}</span>{!c.effective_to ? <Badge variant="success">ساري</Badge> : <Badge variant="secondary">منتهٍ</Badge>}</div>
                  <p className="mt-1 text-xs text-muted-foreground">من {formatDate(c.effective_from)} {c.effective_to ? `إلى ${formatDate(c.effective_to)}` : ""} · تعليق {c.hold_days} يوم{c.renewal_eligible_months ? ` · تجديد لأول ${c.renewal_eligible_months} شهر` : ""}</p>
                  {c.terms ? <p className="mt-1 text-xs">{c.terms}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </Section>
        <Section title="الملف">
          <ActionForm action={updatePromoterAction} className="sm:grid-cols-2">
            <input type="hidden" name="id" value={p.id} />
            <SelectField name="status" label="الحالة" options={{ active: "نشط", suspended: "موقوف", terminated: "منتهي الخدمة" }} defaultValue={p.status} />
            <SelectField name="manager_id" label="مدير الفريق" placeholder="بدون" options={managers.map((m) => ({ value: m.id, label: m.full_name }))} defaultValue={p.manager_id ?? ""} />
            <SelectField name="governorate" label="المحافظة" placeholder="—" options={GOVERNORATES.map((g) => ({ value: g, label: g }))} defaultValue={p.governorate ?? ""} />
            <TextField name="city" label="المنطقة" defaultValue={p.city ?? ""} />
            <TextAreaField name="notes" label="ملاحظات داخلية" rows={2} defaultValue={p.notes ?? ""} className="sm:col-span-2" />
            <div className="sm:col-span-2"><SubmitButton variant="fire">حفظ</SubmitButton></div>
          </ActionForm>
          <DetailList className="mt-4" items={[["الهاتف", <span key="p" dir="ltr">{p.phone ?? "—"}</span>], ["البريد", <span key="e" dir="ltr">{p.email ?? "—"}</span>]]} />
        </Section>
      </div>
      <Section title="آخر المشاريع" className="mt-6">
        {projects.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد مشاريع بعد.</p> : (
          <Table>
            <THead><TR><TH>المشروع</TH><TH>المنتج</TH><TH>الحالة</TH><TH>التاريخ</TH></TR></THead>
            <TBody>{projects.map((r) => (
              <TR key={r.id}><TD><Link className="font-semibold hover:text-primary" href={`/admin/projects/${r.id}`}>{r.business}</Link><span className="block text-xs text-muted-foreground">{r.code}</span></TD>
                <TD className="text-sm">{r.product}</TD><TD><StatusBadge map={PROJECT_STATUS} value={r.status} /></TD><TD className="text-xs">{formatDate(r.created_at)}</TD></TR>
            ))}</TBody>
          </Table>
        )}
      </Section>
    </>
  );
}
