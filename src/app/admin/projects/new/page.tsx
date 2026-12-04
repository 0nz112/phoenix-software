import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ProjectForm } from "@/components/projects/project-form";

export default async function NewProjectPage() {
  const me = await requirePermission("projects.manage");
  const d = await db.asUser(me.id, async (q) => ({
    products: await q.query<{ id: string; name: string }>("select id, name from products where status = 'active' and deleted_at is null order by sort_order"),
    plans: await q.query<{ id: string; product_id: string; name: string }>("select id, product_id, name from product_plans where is_active order by sort_order"),
    customers: await q.query<{ id: string; full_name: string; phone: string }>("select id, full_name, phone from customers where deleted_at is null order by full_name limit 2000"),
    promoters: await q.query<{ id: string; full_name: string }>("select p.id, u.full_name from promoters p join users u on u.id = p.id where p.status = 'active' order by u.full_name"),
  }));
  return (
    <>
      <PageHeader title="مشروع جديد" description="سجّل عميلاً ومشروعه التجاري والنظام المطلوب." />
      <div className="max-w-3xl"><ProjectForm {...d} /></div>
    </>
  );
}
