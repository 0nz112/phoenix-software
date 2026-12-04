import Link from "next/link";
import { FileSpreadsheet, Printer } from "lucide-react";
import { db } from "@/lib/db";
import { getPermissions, requireUser } from "@/lib/auth/dal";
import { REPORTS, parseFilters, runReport } from "@/lib/reports";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ReportTable } from "@/components/report-table";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { redirect } from "next/navigation";
import { FinanceNav, RangeForm } from "../finance/finance-nav";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const perms = await getPermissions(me.id);
  const available = Object.entries(REPORTS).filter(([, r]) => perms.has(r.permission));
  if (!available.length) redirect("/forbidden");
  const type = sp.type && available.some(([k]) => k === sp.type) ? sp.type : available[0][0];
  const f = parseFilters(sp);
  const { report, products, promoters } = await db.asUser(me.id, async (q) => ({
    report: (await runReport(q, type, f))!,
    products: await q.query<{ id: string; name: string }>("select id, name from products where deleted_at is null order by sort_order"),
    promoters: await q.query<{ id: string; full_name: string }>("select p.id, u.full_name from promoters p join users u on u.id = p.id order by u.full_name"),
  }));
  const qs = new URLSearchParams({ type, from: f.from, to: f.to, ...(f.product ? { product: f.product } : {}), ...(f.promoter ? { promoter: f.promoter } : {}) }).toString();
  return (
    <>
      <PageHeader title="مركز التقارير" description="كل تقرير قابل للتصدير إلى Excel أو PDF بنفس الفلاتر."
        actions={<>
          <Button asChild variant="outline" size="sm"><a href={`/api/reports/${type}?${qs}`}><FileSpreadsheet /> Excel</a></Button>
          <Button asChild variant="fire" size="sm"><Link href={`/print/reports/${type}?${qs}`} target="_blank"><Printer /> PDF / طباعة</Link></Button>
        </>} />
      {perms.has("finance.view") ? <FinanceNav active="/admin/reports" /> : null}
      <div className="mb-4 flex flex-wrap gap-2">
        {available.map(([k, r]) => (
          <Link key={k} href={`?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(qs)), type: k })}`}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm transition-colors", k === type ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border hover:bg-muted")}>{r.title}</Link>
        ))}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{report.description}</p>
      <RangeForm from={f.from} to={f.to}>
        <input type="hidden" name="type" value={type} />
        <select name="product" defaultValue={f.product ?? ""} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm" aria-label="المنتج">
          <option value="">كل المنتجات</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select name="promoter" defaultValue={f.promoter ?? ""} className="h-10 rounded-[var(--radius-md)] border border-input bg-card px-3 text-sm" aria-label="المروج">
          <option value="">كل المروجين</option>{promoters.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
      </RangeForm>
      <ReportTable report={report} />
    </>
  );
}
