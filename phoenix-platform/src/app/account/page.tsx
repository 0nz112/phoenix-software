import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function AccountPage() {
  const user = await requireUser();
  const events = await db.asUser(user.id, (q) =>
    q.query<{ id: number; success: boolean; ip: string | null; user_agent: string | null; created_at: Date }>(
      "select id, success, host(ip) as ip, user_agent, created_at from login_events where user_id = $1 order by created_at desc limit 15",
      [user.id],
    ),
  );
  const fmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Baghdad" });
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-xl">{user.full_name}</CardTitle>
          <Badge>{ROLE_LABELS[user.role]}</Badge>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div><p className="text-muted-foreground">البريد الإلكتروني</p><p dir="ltr" className="text-right font-medium">{user.email ?? "—"}</p></div>
          <div><p className="text-muted-foreground">اسم المستخدم</p><p dir="ltr" className="text-right font-medium">{user.username ?? "—"}</p></div>
          <div className="sm:col-span-2"><Button asChild variant="outline"><Link href="/account/change-password">تغيير كلمة المرور</Link></Button></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>سجل آخر تسجيلات الدخول</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex items-center gap-2">
                  <Badge variant={e.success ? "success" : "destructive"}>{e.success ? "ناجح" : "فاشل"}</Badge>
                  <span className="text-muted-foreground">{fmt.format(e.created_at)}</span>
                </span>
                <span dir="ltr" className="max-w-full truncate text-xs text-muted-foreground">{e.ip ?? "—"} · {e.user_agent?.slice(0, 60) ?? ""}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
