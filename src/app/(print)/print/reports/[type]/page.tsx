import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getPermissions, requireUser } from "@/lib/auth/dal";
import { REPORTS, parseFilters, runReport } from "@/lib/reports";
import { PhoenixLogo } from "@/components/brand/logo";
import { PrintButton } from "@/components/print-button";
import { ReportTable } from "@/components/report-table";
import { formatDate, formatDateTime } from "@/lib/utils";

export default async function PrintReport({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ type }, sp] = await Promise.all([params, searchParams]);
  const me = await requireUser();
  const meta = REPORTS[type];
  if (!meta) notFound();
  if (!(await getPermissions(me.id)).has(meta.permission)) redirect("/forbidden");
  const f = parseFilters(sp);
  const { report, company } = await db.asUser(me.id, async (q) => ({
    report: (await runReport(q, type, f))!,
    company: (await q.one<{ company_name: string; legal_name: string | null }>("select company_name, legal_name from company_settings where id = 1"))!,
  }));
  return (
    <main className="mx-auto max-w-[1100px] p-6 print:p-0">
      <header className="mb-6 flex items-start justify-between gap-4 border-b-2 border-[#e0480f] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold">{meta.title}</h1>
          <p className="mt-1 text-sm text-neutral-600">الفترة: {formatDate(f.from)} — {formatDate(f.to)} · أُصدر في {formatDateTime(new Date())} بواسطة {me.full_name}</p>
        </div>
        <div className="text-left"><PhoenixLogo /><p className="mt-1 text-xs text-neutral-500">{company.legal_name ?? company.company_name}</p></div>
      </header>
      <div className="mb-4 print:hidden"><PrintButton auto /></div>
      <ReportTable report={report} compact />
      <p className="mt-6 text-center text-[10px] text-neutral-500">تقرير مُولّد آلياً من منصة PHOENIX — البيانات من السجل المالي غير القابل للتعديل.</p>
    </main>
  );
}
