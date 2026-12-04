import { CheckCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatDateTime } from "@/lib/utils";
import { markAllReadAction, openNotificationAction } from "./actions";

export const metadata = { title: "الإشعارات" };

export default async function NotificationsPage() {
  const me = await requireUser();
  const rows = await db.asUser(me.id, (q) => q.query<{ id: string; title: string; body: string | null; link: string | null; read_at: Date | null; created_at: Date }>(
    "select id, title, body, link, read_at, created_at from notifications order by created_at desc limit 100"));
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">الإشعارات</h1>
        {rows.some((r) => !r.read_at) ? <form action={markAllReadAction}><Button variant="outline" size="sm"><CheckCheck /> تحديد الكل كمقروء</Button></form> : null}
      </div>
      {rows.length === 0 ? <EmptyState title="لا توجد إشعارات" description="ستصلك هنا تنبيهات الاشتراكات والدفعات والعمولات والطلبات." /> : (
        <ul className="grid gap-2">
          {rows.map((n) => (
            <li key={n.id}>
              <form action={openNotificationAction}>
                <input type="hidden" name="id" value={n.id} />
                <button className={cn("w-full rounded-[var(--radius-lg)] border p-4 text-start transition-colors hover:border-primary/40", n.read_at ? "border-border bg-card" : "border-primary/30 bg-primary/5")}>
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{!n.read_at ? <span className="me-2 inline-block size-2 rounded-full bg-primary align-middle" /> : null}{n.title}</span>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(n.created_at)}</span>
                  </span>
                  {n.body ? <span className="mt-1 block text-sm text-muted-foreground">{n.body}</span> : null}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
