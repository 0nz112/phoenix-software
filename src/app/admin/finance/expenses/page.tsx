import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { getPermissions, requirePermission } from "@/lib/auth/dal";
import { parseFilters } from "@/lib/reports";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DialogForm } from "@/components/admin/dialog-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { EXPENSE_CATEGORY } from "@/lib/labels";
import { formatDate, formatMoney, todayIso } from "@/lib/utils";
import { FinanceNav, RangeForm } from "../finance-nav";
import { recordExpenseAction, reverseExpenseAction } from "../actions";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requirePermission("finance.view");
  const perms = await getPermissions(me.id);
  const f = parseFilters(sp);
  const cat = sp.category && sp.category in EXPENSE_CATEGORY ? sp.category : null;
  const { rows, byCat } = await db.asUser(me.id, async (q) => ({
    rows: await q.query<{ id: string; number: string; category: string; description: string; amount: string; expense_date: string; vendor: string | null; reference: string | null; reversal_of: string | null; reversed: boolean; file_id: string | null; recorder: string | null }>(
      `select e.id, e.number, e.category, e.description, e.amount, e.expense_date, e.vendor, e.reference, e.reversal_of,
              exists(select 1 from expenses r where r.reversal_of = e.id) as reversed, f.id as file_id, u.full_name as recorder
         from expenses e left join files f on f.entity_type = 'expense' and f.entity_id = e.id left join users u on u.id = e.recorded_by
        where e.expense_date between $1 and $2 and ($3::text is null or e.category::text = $3) order by e.expense_date desc, e.created_at desc`, [f.from, f.to, cat]),
    byCat: await q.query<{ category: string; total: string }>("select category, sum(amount) as total from expenses where expense_date between $1 and $2 group by category order by total desc", [f.from, f.to]),
  }));
  const total = rows.reduce((a, r) => a + Number(r.amount), 0);
  return (
    <>
      <PageHeader title="المصروفات" description="المصروفات لا تُحذف ولا تُعدّل — التصحيح يتم بقيد عكسي موثّق."
        actions={perms.has("expenses.manage") ? (
          <DialogForm trigger={<><Plus /> مصروف جديد</>} triggerProps={{ variant: "fire" }} title="تسجيل مصروف" action={recordExpenseAction} submitLabel="تسجيل">
            <SelectField name="category" label="الفئة" required options={EXPENSE_CATEGORY} />
            <TextField name="amount" label="المبلغ (د.ع)" required inputMode="decimal" dir="ltr" />
            <TextField name="description" label="الوصف" required className="sm:col-span-2" />
            <TextField name="expense_date" label="التاريخ" type="date" required defaultValue={todayIso()} max={todayIso()} />
            <TextField name="vendor" label="الجهة / المورّد" />
            <TextField name="reference" label="رقم الفاتورة / المرجع" dir="ltr" />
            <TextField name="attachment" label="مرفق (صورة أو PDF)" type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="[&_input]:h-auto [&_input]:py-2" />
          </DialogForm>
        ) : null} />
      <FinanceNav active="/admin/finance/expenses" />
      <RangeForm from={f.from} to={f.to}>
        <select name="category" defaultValue={cat ?? ""} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm" aria-label="الفئة">
          <option value="">كل الفئات</option>{Object.entries(EXPENSE_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </RangeForm>
      {byCat.length ? (
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          {byCat.map((c) => <span key={c.category} className="rounded-full border border-border bg-card px-3 py-1">{EXPENSE_CATEGORY[c.category]}: <b>{formatMoney(c.total)}</b></span>)}
          <span className="rounded-full bg-primary/15 px-3 py-1 font-semibold text-primary">الإجمالي: {formatMoney(total)}</span>
        </div>
      ) : null}
      {rows.length === 0 ? <EmptyState title="لا توجد مصروفات في هذه الفترة" /> : (
        <Table>
          <THead><TR><TH>الرقم</TH><TH>التاريخ</TH><TH>الفئة</TH><TH>الوصف</TH><TH>المبلغ</TH><TH>مرفق</TH><TH /></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id} className={r.reversed ? "opacity-60" : ""}>
              <TD className="whitespace-nowrap text-sm">{r.number}</TD>
              <TD className="whitespace-nowrap text-xs">{formatDate(r.expense_date)}</TD>
              <TD className="text-sm">{EXPENSE_CATEGORY[r.category]}</TD>
              <TD className="text-sm">{r.description}{r.vendor ? <span className="block text-xs text-muted-foreground">{r.vendor}{r.reference ? ` · ${r.reference}` : ""}</span> : null}</TD>
              <TD className={`whitespace-nowrap font-semibold ${Number(r.amount) < 0 ? "text-success" : ""}`}>{formatMoney(r.amount)}</TD>
              <TD>{r.file_id ? <a className="text-xs text-primary hover:underline" href={`/api/files/${r.file_id}`} target="_blank" rel="noopener">عرض</a> : "—"}</TD>
              <TD>{!r.reversed && !r.reversal_of && perms.has("expenses.manage") ? (
                <DialogForm trigger="عكس" triggerProps={{ variant: "ghost", className: "text-destructive" }} title={`عكس ${r.number}`} action={reverseExpenseAction} submitLabel="عكس" destructive>
                  <input type="hidden" name="id" value={r.id} /><TextAreaField name="reason" label="السبب" required rows={2} className="sm:col-span-2" />
                </DialogForm>
              ) : r.reversed ? <span className="text-xs text-muted-foreground">معكوس</span> : null}</TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
