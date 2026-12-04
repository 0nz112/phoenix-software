import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { PlanFields, ProductFields, type PlanDefaults, type ProductDefaults } from "@/components/admin/product-fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoney } from "@/lib/utils";
import { savePlanAction, saveProductAction } from "../actions";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("products.manage");
  const data = await db.asUser(me.id, async (q) => {
    const p = await q.one<ProductDefaults & { id: string }>("select id, name, slug, tagline, description, category, icon, video_url, operating_cost, status, is_featured, sort_order, features from products where id = $1 and deleted_at is null", [id]);
    if (!p) return null;
    const plans = await q.query<PlanDefaults & { id: string }>("select id, name, description, monthly_price, yearly_price, setup_fee, duration_months, is_active, is_featured, sort_order, features, extras from product_plans where product_id = $1 order by sort_order, monthly_price nulls last", [id]);
    return { p, plans };
  });
  if (!data) notFound();
  const { p, plans } = data;
  return (
    <>
      <PageHeader title={p.name!} description="تعديل بيانات المنتج وباقاته"
        actions={<Button asChild size="sm" variant="outline"><Link href={`/services/${p.slug}`} target="_blank"><ExternalLink /> عرض في الموقع</Link></Button>} />
      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <Section title="بيانات المنتج">
          <ActionForm action={saveProductAction} className="sm:grid-cols-2">
            <input type="hidden" name="id" value={p.id} />
            <ProductFields d={p} />
            <div className="sm:col-span-2"><SubmitButton variant="fire">حفظ المنتج</SubmitButton></div>
          </ActionForm>
        </Section>
        <Section title="الباقات والأسعار" actions={
          <DialogForm trigger={<><Plus /> باقة جديدة</>} triggerProps={{ variant: "fire" }} title="باقة جديدة" action={savePlanAction} wide>
            <PlanFields productId={p.id} />
          </DialogForm>
        }>
          {plans.length === 0 ? <EmptyState title="لا توجد باقات" description="بدون باقات يعرض الموقع زر «اطلب عرض سعر» لهذا المنتج." /> : (
            <ul className="grid gap-3">
              {plans.map((pl) => (
                <li key={pl.id} className="rounded-[var(--radius-lg)] border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{pl.name} {pl.is_featured ? <Badge>الأكثر طلباً</Badge> : null} {!pl.is_active ? <Badge variant="secondary">مخفية</Badge> : null}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {pl.monthly_price ? `${formatMoney(pl.monthly_price)} شهرياً` : "—"} · {pl.yearly_price ? `${formatMoney(pl.yearly_price)} سنوياً` : "لا يوجد سنوي"}
                        {Number(pl.setup_fee) > 0 ? ` · تأسيس ${formatMoney(pl.setup_fee)}` : ""}
                      </p>
                    </div>
                    <DialogForm trigger="تعديل" title={`تعديل ${pl.name}`} action={savePlanAction} wide>
                      <PlanFields productId={p.id} d={pl} />
                    </DialogForm>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
