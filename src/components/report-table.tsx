import { cn, formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/utils";
import type { Column, Report } from "@/lib/reports";

export function cell(c: Column, v: unknown) {
  if (v == null || v === "") return "—";
  switch (c.type) {
    case "money": return formatMoney(v as string);
    case "number": return formatNumber(v as number);
    case "date": return formatDate(v as string);
    case "datetime": return formatDateTime(v as string);
    default: return String(v);
  }
}

export function ReportTable({ report, compact }: { report: Report; compact?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-card print:overflow-visible print:rounded-none print:border-0">
      <table className={cn("w-full text-sm", compact && "text-[11px]")}>
        <thead className="bg-muted/50 print:bg-transparent">
          <tr className="border-b border-border">{report.columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2.5 text-start text-xs font-semibold text-muted-foreground print:px-1.5 print:text-black">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {report.rows.length === 0 ? (
            <tr><td colSpan={report.columns.length} className="px-3 py-8 text-center text-muted-foreground">لا توجد بيانات في هذه الفترة.</td></tr>
          ) : report.rows.map((r, i) => (
            <tr key={i} className="border-b border-border/60 print:break-inside-avoid">
              {report.columns.map((c) => <td key={c.key} className={cn("px-3 py-2 print:px-1.5 print:py-1", (c.type === "money" || c.type === "number") && "whitespace-nowrap tabular", c.type === "money" && Number(r[c.key]) < 0 && "text-destructive")}>{cell(c, r[c.key])}</td>)}
            </tr>
          ))}
        </tbody>
        {report.totals && report.rows.length ? (
          <tfoot><tr className="border-t-2 border-border font-bold">
            {report.columns.map((c, i) => <td key={c.key} className="whitespace-nowrap px-3 py-2.5 print:px-1.5">{i === 0 ? "الإجمالي" : c.key in report.totals! ? cell(c, report.totals![c.key]) : ""}</td>)}
          </tr></tfoot>
        ) : null}
      </table>
    </div>
  );
}
