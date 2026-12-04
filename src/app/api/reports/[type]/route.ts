import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { getCurrentUser, getPermissions } from "@/lib/auth/dal";
import { REPORTS, parseFilters, runReport } from "@/lib/reports";
import { formatDate, formatDateTime } from "@/lib/utils";

/** Excel export — same data, filters and permissions as the on-screen report. */
export async function GET(req: Request, ctx: { params: Promise<{ type: string }> }) {
  const { type } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || user.must_change_password) return new Response("Unauthorized", { status: 401 });
  const meta = REPORTS[type];
  if (!meta) return new Response("Not found", { status: 404 });
  const perms = await getPermissions(user.id);
  if (!perms.has(meta.permission)) return new Response("Forbidden", { status: 403 });
  const f = parseFilters(Object.fromEntries(new URL(req.url).searchParams));
  const report = await db.asUser(user.id, (q) => runReport(q, type, f));
  if (!report) return new Response("Not found", { status: 404 });

  const wb = new ExcelJS.Workbook();
  wb.creator = "PHOENIX";
  wb.created = new Date();
  const ws = wb.addWorksheet(meta.title.slice(0, 31), { views: [{ rightToLeft: true, state: "frozen", ySplit: 4 }] });
  ws.addRow([meta.title]).font = { bold: true, size: 14 };
  ws.addRow([`الفترة: ${f.from} إلى ${f.to}`, "", `تاريخ الإصدار: ${formatDateTime(new Date())}`]);
  ws.addRow([]);
  const header = ws.addRow(report.columns.map((c) => c.label));
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0480F" } }; c.alignment = { horizontal: "center" }; });
  for (const r of report.rows) {
    ws.addRow(report.columns.map((c) => {
      const v = r[c.key];
      if (v == null) return "";
      if (c.type === "money" || c.type === "number") return Number(v);
      if (c.type === "date") return formatDate(v as string);
      if (c.type === "datetime") return formatDateTime(v as string);
      return String(v);
    }));
  }
  if (report.totals && report.rows.length) {
    const t = ws.addRow(report.columns.map((c, i) => (i === 0 ? "الإجمالي" : c.key in report.totals! ? report.totals![c.key] : "")));
    t.font = { bold: true };
  }
  report.columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.max(12, c.label.length + 6, c.type === "money" ? 16 : 0);
    if (c.type === "money") col.numFmt = '#,##0 "د.ع"';
    if (c.type === "number") col.numFmt = "#,##0";
  });
  const buf = await wb.xlsx.writeBuffer();
  const name = `phoenix-${type}-${f.from}_${f.to}.xlsx`;
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
