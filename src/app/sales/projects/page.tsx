import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { listProjects } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Pagination, Toolbar, pageOf } from "@/components/admin/toolbar";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PROJECT_STATUS } from "@/lib/labels";
import { formatDate } from "@/lib/utils";

export default async function SalesProjects({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const me = await requireRole(["sales_rep", "sales_manager"]);
  const { limit, offset, page } = pageOf(sp, 20);
  const rows = await db.asUser(me.id, (q) => listProjects(q, { q: sp.q, status: sp.status, limit, offset }));
  return (
    <>
      <PageHeader title={me.role === "sales_manager" ? "مشاريع الفريق" : "مشاريعي"} description="تابع كل مشروع من الزيارة الأولى حتى التفعيل."
        actions={<Button asChild variant="fire" size="sm"><Link href="/sales/projects/new"><Plus /> مشروع جديد</Link></Button>} />
      <Toolbar q={sp.q} filters={[{ name: "status", label: "الحالة", options: { presale: "قبل البيع", ...Object.fromEntries(Object.entries(PROJECT_STATUS).map(([k, v]) => [k, v.label])) }, value: sp.status }]} />
      {rows.length === 0 ? (
        <EmptyState title="لا توجد مشاريع بعد" description="ابدأ بتسجيل أول مشروع زرته." action={<Button asChild variant="fire"><Link href="/sales/projects/new">تسجيل مشروع</Link></Button>} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/sales/projects/${r.id}`} className="block h-full rounded-[var(--radius-xl)] border border-border bg-card p-4 transition-colors hover:border-primary/40">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-semibold">{r.business}</p><p className="text-xs text-muted-foreground">{r.owner} · <span dir="ltr">{r.phone}</span></p></div>
                  <StatusBadge map={PROJECT_STATUS} value={r.status} />
                </div>
                <p className="mt-3 text-sm">{r.product}{r.plan ? ` — ${r.plan}` : ""}</p>
                <p className="mt-1 text-xs text-muted-foreground">{r.governorate ?? ""} · {formatDate(r.created_at)}{me.role === "sales_manager" && r.promoter ? ` · ${r.promoter}` : ""}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageSize={limit} total={rows[0]?.total ?? 0} params={{ q: sp.q, status: sp.status }} />
    </>
  );
}
