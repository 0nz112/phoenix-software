import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { listProjects } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PROJECT_STATUS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; product?: string; promoter?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("projects.manage");
  const { limit, offset, page } = pageOf(sp);
  const { rows, products, promoters } = await db.asUser(me.id, async (q) => ({
    rows: await listProjects(q, { ...sp, limit, offset }),
    products: await q.query<{ id: string; name: string }>("select id, name from products where deleted_at is null order by sort_order"),
    promoters: await q.query<{ id: string; full_name: string }>("select p.id, u.full_name from promoters p join users u on u.id = p.id order by u.full_name"),
  }));
  return (
    <>
      <PageHeader title="العملاء والمشاريع" description="كل المشاريع من الـ Lead حتى الاشتراك النشط."
        actions={<><Button asChild size="sm" variant="outline"><Link href="/admin/customers">العملاء</Link></Button><Button asChild size="sm" variant="fire"><Link href="/admin/projects/new"><Plus /> مشروع جديد</Link></Button></>} />
      <Toolbar q={sp.q} filters={[
        { name: "status", label: "الحالة", options: { presale: "كل مراحل ما قبل البيع", ...Object.fromEntries(Object.entries(PROJECT_STATUS).map(([k, v]) => [k, v.label])) }, value: sp.status },
        { name: "product", label: "المنتج", options: Object.fromEntries(products.map((p) => [p.id, p.name])), value: sp.product },
        { name: "promoter", label: "المروج", options: Object.fromEntries(promoters.map((p) => [p.id, p.full_name])), value: sp.promoter },
      ]} />
      {rows.length === 0 ? <EmptyState title="لا توجد مشاريع" description="أنشئ مشروعاً أو حوّل طلباً من صفحة CRM." /> : (
        <Table>
          <THead><TR><TH>المشروع</TH><TH>صاحب المشروع</TH><TH>النظام</TH><TH>المروج</TH><TH>المحافظة</TH><TH>التاريخ</TH><TH>الحالة</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link className="font-semibold hover:text-primary" href={`/admin/projects/${r.id}`}>{r.business}</Link><span className="block text-xs text-muted-foreground">{r.code}</span></TD>
              <TD className="text-sm">{r.owner}<span dir="ltr" className="block text-xs text-muted-foreground">{r.phone}</span></TD>
              <TD className="text-sm">{r.product}{r.plan ? <span className="block text-xs text-muted-foreground">{r.plan}</span> : null}</TD>
              <TD className="text-sm">{r.promoter ?? "—"}</TD>
              <TD className="text-sm">{r.governorate ?? "—"}</TD>
              <TD className="whitespace-nowrap text-xs">{formatDate(r.created_at)}</TD>
              <TD><StatusBadge map={PROJECT_STATUS} value={r.status} /></TD>
            </TR>
          ))}</TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status, product: sp.product, promoter: sp.promoter }} />
    </>
  );
}
