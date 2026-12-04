import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DialogForm } from "@/components/admin/dialog-form";
import { ProductFields, CATEGORIES } from "@/components/admin/product-fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { ServiceIcon } from "@/components/site/icons";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PRODUCT_STATUS } from "@/lib/labels";
import { formatNumber } from "@/lib/utils";
import { saveProductAction } from "./actions";

export default async function ProductsPage() {
  const me = await requirePermission("products.manage");
  const rows = await db.asUser(me.id, (q) =>
    q.query<{ id: string; name: string; slug: string; category: string; icon: string | null; status: string; is_featured: boolean; plans: number; subs: number }>(
      `select p.id, p.name, p.slug, p.category, p.icon, p.status, p.is_featured,
              (select count(*)::int from product_plans pl where pl.product_id = p.id and pl.is_active) as plans,
              (select count(*)::int from subscriptions s where s.product_id = p.id and s.status = 'active') as subs
         from products p where p.deleted_at is null order by p.sort_order, p.name`),
  );
  return (
    <>
      <PageHeader title="المنتجات والباقات" description="كل ما يظهر في الموقع من حلول وأسعار يُدار من هنا — لا توجد أسعار ثابتة في الكود."
        actions={
          <DialogForm trigger={<><Plus /> منتج جديد</>} triggerProps={{ variant: "fire" }} title="منتج جديد" action={saveProductAction} wide>
            <ProductFields />
          </DialogForm>
        } />
      <Table>
        <THead><TR><TH>المنتج</TH><TH>التصنيف</TH><TH>الحالة</TH><TH>الباقات</TH><TH>اشتراكات نشطة</TH></TR></THead>
        <TBody>
          {rows.map((p) => (
            <TR key={p.id}>
              <TD>
                <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-semibold hover:text-primary">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><ServiceIcon name={p.icon} className="size-4" /></span>
                  <span>{p.name}{p.is_featured ? <Badge className="ms-2">مميز</Badge> : null}<span dir="ltr" className="block text-xs font-normal text-muted-foreground">/{p.slug}</span></span>
                </Link>
              </TD>
              <TD className="text-sm">{CATEGORIES[p.category] ?? p.category}</TD>
              <TD><StatusBadge map={PRODUCT_STATUS} value={p.status} /></TD>
              <TD>{p.plans ? formatNumber(p.plans) : <span className="text-xs text-warning">لا توجد — يظهر «اطلب عرض سعر»</span>}</TD>
              <TD>{formatNumber(p.subs)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </>
  );
}
