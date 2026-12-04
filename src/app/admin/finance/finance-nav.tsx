import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  ["/admin/finance", "الملخص"], ["/admin/finance/payments", "الدفعات"], ["/admin/finance/commissions", "العمولات والصرف"],
  ["/admin/finance/expenses", "المصروفات"], ["/admin/finance/ledger", "السجل المالي"], ["/admin/reports", "التقارير والتصدير"],
] as const;

export function FinanceNav({ active }: { active: string }) {
  return (
    <nav aria-label="أقسام المالية" className="mb-6 flex gap-1 overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-card p-1">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
          className={cn("whitespace-nowrap rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors", active === href ? "bg-fire text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function RangeForm({ from, to, children }: { from: string; to: string; children?: React.ReactNode }) {
  return (
    <form className="mb-6 flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs text-muted-foreground">من<input type="date" name="from" defaultValue={from} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm text-foreground" /></label>
      <label className="grid gap-1 text-xs text-muted-foreground">إلى<input type="date" name="to" defaultValue={to} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm text-foreground" /></label>
      {children}
      <button className="h-10 rounded-[var(--radius-md)] bg-secondary px-4 text-sm font-semibold text-secondary-foreground">تطبيق</button>
    </form>
  );
}
