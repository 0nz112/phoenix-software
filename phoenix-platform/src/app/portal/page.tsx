import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, formatMoney } from "@/lib/utils";

const STATUS: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "info" }> = {
  active: { label: "نشط", variant: "success" },
  expiring_soon: { label: "ينتهي قريباً", variant: "warning" },
  pending: { label: "قيد التفعيل", variant: "info" },
  expired: { label: "منتهٍ", variant: "destructive" },
  suspended: { label: "متوقف", variant: "secondary" },
  cancelled: { label: "ملغى", variant: "secondary" },
};

export default async function PortalHome() {
  const user = await requireRole(["customer"]);
  const subs = await db.asUser(user.id, (q) =>
    q.query<{ id: string; code: string; display_status: string; end_date: Date; days_left: number; price: string; product: string; business: string; plan: string | null }>(`
      select s.id, s.code, s.display_status, s.end_date, s.days_left, s.price, p.name as product, b.name as business, pl.name as plan
        from subscriptions_overview s
        join products p on p.id = s.product_id
        join businesses b on b.id = s.business_id
        left join product_plans pl on pl.id = s.plan_id
       order by s.end_date`),
  );
  return (
    <>
      <PageHeader title={`أهلاً، ${user.full_name}`} description="اشتراكاتك الحالية وحالتها." />
      {subs.length === 0 ? (
        <EmptyState title="لا توجد اشتراكات بعد" description="عند تفعيل نظامك سيظهر هنا مع تاريخ التجديد." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subs.map((s) => {
            const st = STATUS[s.display_status] ?? STATUS.pending;
            return (
              <Card key={s.id}>
                <CardHeader className="flex-row items-start justify-between">
                  <div>
                    <CardTitle>{s.product}</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">{s.business} · {s.plan ?? "باقة مخصصة"}</p>
                  </div>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-muted-foreground">ينتهي في</p><p className="font-semibold">{formatDate(s.end_date)}</p></div>
                  <div><p className="text-muted-foreground">قيمة الاشتراك</p><p className="font-semibold">{formatMoney(s.price)}</p></div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
