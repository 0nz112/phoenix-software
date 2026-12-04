import "server-only";
import type { Db } from "@/lib/db/core";
import { COMMISSION_KIND, COMMISSION_STATUS, EXPENSE_CATEGORY, METHOD, PAYMENT_KIND, SUB_STATUS, CYCLE } from "@/lib/labels";

export type ColType = "text" | "money" | "number" | "date" | "datetime";
export type Column = { key: string; label: string; type?: ColType };
export type Report = { title: string; description: string; columns: Column[]; rows: Record<string, unknown>[]; totals?: Record<string, number> };
export type Filters = { from: string; to: string; product?: string | null; promoter?: string | null };

export const REPORTS: Record<string, { title: string; description: string; permission: string }> = {
  financial: { title: "الملخص المالي الشهري", description: "الإيرادات المحصلة والعمولات والمصروفات وصافي الربح لكل شهر في الفترة.", permission: "finance.view" },
  products: { title: "الإيرادات حسب المنتج", description: "المحصّل والعمولات وعدد الاشتراكات لكل منتج.", permission: "finance.view" },
  payments: { title: "سجل الدفعات", description: "كل الدفعات والإيصالات المسجلة في الفترة.", permission: "finance.view" },
  promoters: { title: "أداء المروجين", description: "المشاريع والاشتراكات الجديدة والتجديدات والعمولات لكل مروج.", permission: "finance.view" },
  commissions: { title: "سجل العمولات", description: "كل حركات العمولات في الفترة مع حالتها.", permission: "finance.view" },
  expenses: { title: "المصروفات", description: "المصروفات المسجلة حسب الفئة.", permission: "finance.view" },
  subscriptions: { title: "حالة الاشتراكات", description: "كل الاشتراكات مع حالتها وتاريخ الانتهاء.", permission: "reports.view" },
  renewals: { title: "التجديدات", description: "الاشتراكات المجددة في الفترة.", permission: "reports.view" },
};

const sum = (rows: Record<string, unknown>[], keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, rows.reduce((a, r) => a + Number(r[k] ?? 0), 0)]));

const BAGHDAD = (col: string) => `(${col} at time zone 'Asia/Baghdad')::date`;

export async function runReport(q: Db, type: string, f: Filters): Promise<Report | null> {
  const meta = REPORTS[type];
  if (!meta) return null;
  const base = { title: meta.title, description: meta.description };
  switch (type) {
    case "financial": {
      const rows = await q.query(
        `with m as (select generate_series(date_trunc('month', $1::date), date_trunc('month', $2::date), interval '1 month')::date as m)
         select to_char(m.m, 'YYYY-MM') as month,
                coalesce(sum(le.cash_effect) filter (where le.entry_type in ('payment_received','payment_reversed')), 0) as revenue,
                -coalesce(sum(le.profit_effect) filter (where le.entry_type in ('commission_accrued','commission_reversed')), 0) as commissions,
                -coalesce(sum(le.profit_effect) filter (where le.entry_type in ('expense_recorded','expense_reversed')), 0) as expenses,
                coalesce(sum(le.profit_effect), 0) as net_profit,
                -coalesce(sum(le.cash_effect) filter (where le.entry_type = 'payout_made'), 0) as payouts,
                coalesce(sum(le.cash_effect), 0) as net_cash
           from m left join ledger_entries le on date_trunc('month', ${BAGHDAD("le.occurred_at")}) = m.m
                  and ${BAGHDAD("le.occurred_at")} between $1 and $2
          group by m.m order by m.m`, [f.from, f.to]);
      return { ...base, columns: [
        { key: "month", label: "الشهر" }, { key: "revenue", label: "الإيرادات المحصلة", type: "money" }, { key: "commissions", label: "العمولات", type: "money" },
        { key: "expenses", label: "المصروفات", type: "money" }, { key: "net_profit", label: "صافي الربح", type: "money" }, { key: "payouts", label: "عمولات مصروفة", type: "money" },
        { key: "net_cash", label: "صافي التدفق النقدي", type: "money" }],
        rows, totals: sum(rows, ["revenue", "commissions", "expenses", "net_profit", "payouts", "net_cash"]) };
    }
    case "products": {
      const rows = await q.query(
        `select p.name as product,
                (select count(*) from subscriptions s where s.product_id = p.id and s.status = 'active')::int as active_subs,
                (select count(*) from subscriptions s where s.product_id = p.id and s.activated_at is not null and ${BAGHDAD("s.activated_at")} between $1 and $2)::int as new_subs,
                coalesce((select sum(pay.amount) from payments pay join subscriptions s on s.id = pay.subscription_id where s.product_id = p.id and ${BAGHDAD("pay.paid_at")} between $1 and $2), 0) as revenue,
                coalesce((select sum(ct.amount) from commission_transactions ct join subscriptions s on s.id = ct.subscription_id where s.product_id = p.id and ct.status <> 'cancelled' and ct.earned_on between $1 and $2), 0) as commissions
           from products p where p.deleted_at is null order by revenue desc, p.sort_order`, [f.from, f.to]);
      for (const r of rows) r.net = Number(r.revenue) - Number(r.commissions);
      return { ...base, columns: [
        { key: "product", label: "المنتج" }, { key: "active_subs", label: "اشتراكات نشطة", type: "number" }, { key: "new_subs", label: "جديدة في الفترة", type: "number" },
        { key: "revenue", label: "المحصّل", type: "money" }, { key: "commissions", label: "العمولات", type: "money" }, { key: "net", label: "الصافي قبل المصروفات", type: "money" }],
        rows, totals: sum(rows, ["active_subs", "new_subs", "revenue", "commissions", "net"]) };
    }
    case "payments": {
      const rows = await q.query(
        `select pay.receipt_number, pay.paid_at, c.full_name as customer, b.name as business, p.name as product, pay.kind, pay.method, pay.reference, pay.amount
           from payments pay join customers c on c.id = pay.customer_id left join subscriptions s on s.id = pay.subscription_id
           left join businesses b on b.id = s.business_id left join products p on p.id = s.product_id
          where ${BAGHDAD("pay.paid_at")} between $1 and $2 and ($3::uuid is null or s.product_id = $3) and ($4::uuid is null or s.promoter_id = $4)
          order by pay.paid_at desc`, [f.from, f.to, f.product ?? null, f.promoter ?? null]);
      for (const r of rows) { r.kind = PAYMENT_KIND[r.kind as string] ?? r.kind; r.method = METHOD[r.method as string] ?? r.method; }
      return { ...base, columns: [
        { key: "receipt_number", label: "الإيصال" }, { key: "paid_at", label: "التاريخ", type: "datetime" }, { key: "customer", label: "العميل" }, { key: "business", label: "المشروع" },
        { key: "product", label: "المنتج" }, { key: "kind", label: "النوع" }, { key: "method", label: "الطريقة" }, { key: "reference", label: "المرجع" }, { key: "amount", label: "المبلغ", type: "money" }],
        rows, totals: sum(rows, ["amount"]) };
    }
    case "promoters": {
      const rows = await q.query(
        `select u.full_name as promoter, pr.code, pr.governorate,
                (select count(*) from projects x where x.promoter_id = pr.id and x.deleted_at is null and ${BAGHDAD("x.created_at")} between $1 and $2)::int as projects,
                (select count(*) from commission_transactions ct where ct.promoter_id = pr.id and ct.kind = 'first_sale' and ct.status <> 'cancelled' and ct.earned_on between $1 and $2)::int as new_subs,
                (select count(*) from commission_transactions ct where ct.promoter_id = pr.id and ct.kind = 'renewal' and ct.status <> 'cancelled' and ct.earned_on between $1 and $2)::int as renewals,
                coalesce((select sum(amount) from commission_transactions ct where ct.promoter_id = pr.id and ct.status <> 'cancelled' and ct.earned_on between $1 and $2), 0) as earned,
                coalesce((select sum(amount) from promoter_payouts po where po.promoter_id = pr.id and ${BAGHDAD("po.paid_at")} between $1 and $2), 0) as paid,
                coalesce((select sum(amount) from commission_transactions ct where ct.promoter_id = pr.id and ct.status in ('pending','approved')), 0) as outstanding
           from promoters pr join users u on u.id = pr.id where ($3::uuid is null or pr.id = $3) order by earned desc, u.full_name`, [f.from, f.to, f.promoter ?? null]);
      return { ...base, columns: [
        { key: "promoter", label: "المروج" }, { key: "code", label: "الرمز" }, { key: "governorate", label: "المحافظة" }, { key: "projects", label: "مشاريع جديدة", type: "number" },
        { key: "new_subs", label: "اشتراكات جديدة", type: "number" }, { key: "renewals", label: "تجديدات", type: "number" }, { key: "earned", label: "العمولات المكتسبة", type: "money" },
        { key: "paid", label: "المصروف له", type: "money" }, { key: "outstanding", label: "الرصيد غير المصروف (الكلي)", type: "money" }],
        rows, totals: sum(rows, ["projects", "new_subs", "renewals", "earned", "paid", "outstanding"]) };
    }
    case "commissions": {
      const rows = await q.query(
        `select ct.earned_on, u.full_name as promoter, b.name as business, s.code as subscription, ct.kind, ct.base_amount, ct.amount, ct.status
           from commission_transactions ct join users u on u.id = ct.promoter_id left join subscriptions s on s.id = ct.subscription_id left join businesses b on b.id = s.business_id
          where ct.earned_on between $1 and $2 and ($3::uuid is null or ct.promoter_id = $3) and ($4::uuid is null or s.product_id = $4)
          order by ct.earned_on desc`, [f.from, f.to, f.promoter ?? null, f.product ?? null]);
      for (const r of rows) { r.kind = COMMISSION_KIND[r.kind as string]; r.status = COMMISSION_STATUS[r.status as string]?.label; }
      return { ...base, columns: [
        { key: "earned_on", label: "التاريخ", type: "date" }, { key: "promoter", label: "المروج" }, { key: "business", label: "المشروع" }, { key: "subscription", label: "الاشتراك" },
        { key: "kind", label: "النوع" }, { key: "base_amount", label: "الأساس", type: "money" }, { key: "amount", label: "العمولة", type: "money" }, { key: "status", label: "الحالة" }],
        rows, totals: sum(rows, ["amount"]) };
    }
    case "expenses": {
      const rows = await q.query(
        `select e.number, e.expense_date, e.category, e.description, e.vendor, e.reference, e.amount
           from expenses e where e.expense_date between $1 and $2 order by e.expense_date desc, e.created_at desc`, [f.from, f.to]);
      for (const r of rows) r.category = EXPENSE_CATEGORY[r.category as string];
      return { ...base, columns: [
        { key: "number", label: "الرقم" }, { key: "expense_date", label: "التاريخ", type: "date" }, { key: "category", label: "الفئة" }, { key: "description", label: "الوصف" },
        { key: "vendor", label: "الجهة" }, { key: "reference", label: "المرجع" }, { key: "amount", label: "المبلغ", type: "money" }],
        rows, totals: sum(rows, ["amount"]) };
    }
    case "subscriptions": {
      const rows = await q.query(
        `select s.code, c.full_name as customer, c.phone, b.name as business, p.name as product, u.full_name as promoter, s.billing_cycle, s.price, s.start_date, s.end_date, s.days_left, s.display_status
           from subscriptions_overview s join customers c on c.id = s.customer_id join businesses b on b.id = s.business_id join products p on p.id = s.product_id left join users u on u.id = s.promoter_id
          where ($1::uuid is null or s.product_id = $1) and ($2::uuid is null or s.promoter_id = $2) order by s.end_date`, [f.product ?? null, f.promoter ?? null]);
      for (const r of rows) { r.display_status = SUB_STATUS[r.display_status as string]?.label; r.billing_cycle = CYCLE[r.billing_cycle as string]; }
      return { ...base, columns: [
        { key: "code", label: "الاشتراك" }, { key: "customer", label: "العميل" }, { key: "phone", label: "الهاتف" }, { key: "business", label: "المشروع" }, { key: "product", label: "المنتج" },
        { key: "promoter", label: "المروج" }, { key: "billing_cycle", label: "الدورة" }, { key: "price", label: "السعر", type: "money" }, { key: "start_date", label: "البداية", type: "date" },
        { key: "end_date", label: "النهاية", type: "date" }, { key: "days_left", label: "متبقٍ (يوم)", type: "number" }, { key: "display_status", label: "الحالة" }], rows };
    }
    case "renewals": {
      const rows = await q.query(
        `select r.created_at, s.code, b.name as business, p.name as product, u.full_name as promoter, r.renewal_number, r.new_start_date, r.new_end_date, r.amount
           from subscription_renewals r join subscriptions s on s.id = r.subscription_id join businesses b on b.id = s.business_id join products p on p.id = s.product_id left join users u on u.id = s.promoter_id
          where r.reversed_at is null and ${BAGHDAD("r.created_at")} between $1 and $2 and ($3::uuid is null or s.product_id = $3) and ($4::uuid is null or s.promoter_id = $4)
          order by r.created_at desc`, [f.from, f.to, f.product ?? null, f.promoter ?? null]);
      return { ...base, columns: [
        { key: "created_at", label: "تاريخ التجديد", type: "date" }, { key: "code", label: "الاشتراك" }, { key: "business", label: "المشروع" }, { key: "product", label: "المنتج" },
        { key: "promoter", label: "المروج" }, { key: "renewal_number", label: "رقم التجديد", type: "number" }, { key: "new_start_date", label: "من", type: "date" },
        { key: "new_end_date", label: "إلى", type: "date" }, { key: "amount", label: "المبلغ", type: "money" }], rows, totals: sum(rows, ["amount"]) };
    }
  }
  return null;
}

export function defaultRange() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
  return { from: today.slice(0, 8) + "01", to: today };
}

export function parseFilters(sp: Record<string, string | undefined>): Filters {
  const d = defaultRange();
  const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
  let from = ok(sp.from) ?? d.from, to = ok(sp.to) ?? d.to;
  if (from > to) [from, to] = [to, from];
  return { from, to, product: uuid(sp.product), promoter: uuid(sp.promoter) };
}
