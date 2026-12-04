import type { Metadata } from "next";
import { PhoenixLogo, PhoenixMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/dashboard/stat-card";

export const metadata: Metadata = { title: "نظام التصميم", robots: { index: false } };

const COLORS = [
  ["primary", "Ember — اللون الأساسي"], ["accent", "Flame — الثانوي"], ["gold", "Gold — المميز"], ["crimson", "Crimson"],
  ["background", "الخلفية"], ["card", "البطاقات"], ["muted", "هادئ"], ["foreground", "النص"],
  ["success", "نجاح"], ["warning", "تحذير"], ["destructive", "خطر"], ["info", "معلومة"],
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="border-b border-border pb-2 font-display text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <main id="main" className="mx-auto flex max-w-6xl flex-col gap-12 px-5 py-10">
      <header className="flex items-center justify-between">
        <div>
          <PhoenixLogo />
          <h1 className="mt-4 font-display text-3xl font-extrabold">نظام التصميم <span className="text-fire">PHOENIX</span></h1>
          <p className="mt-1 text-muted-foreground">مستخرج من الهوية الحالية في phoenixiq.online — بدّل الثيم لمعاينة الوضعين.</p>
        </div>
        <ThemeToggle />
      </header>

      <Section title="الشعار">
        <div className="flex flex-wrap items-center gap-6">
          <div className="rounded-[var(--radius-xl)] bg-screen p-8"><PhoenixMark className="size-24" /></div>
          <div className="rounded-[var(--radius-xl)] bg-[#F5ECE2] p-8"><PhoenixMark className="size-24" /></div>
          <div className="rounded-[var(--radius-xl)] bg-fire p-8"><PhoenixMark className="size-24 brightness-0 invert" /></div>
        </div>
      </Section>

      <Section title="الألوان">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {COLORS.map(([token, label]) => (
            <div key={token} className="overflow-hidden rounded-[var(--radius-lg)] border border-border">
              <div className="h-16" style={{ background: `var(--${token})` }} />
              <div className="p-2 text-xs"><p className="font-semibold">{label}</p><p className="text-muted-foreground" dir="ltr">--{token}</p></div>
            </div>
          ))}
          <div className="col-span-2 overflow-hidden rounded-[var(--radius-lg)] border border-border">
            <div className="h-16 bg-fire" />
            <div className="p-2 text-xs"><p className="font-semibold">تدرّج النار</p><p className="text-muted-foreground" dir="ltr">--fire</p></div>
          </div>
        </div>
      </Section>

      <Section title="الخطوط">
        <p className="font-display text-5xl font-extrabold">Alexandria — للعناوين</p>
        <p className="font-display text-2xl font-semibold">نحن لا نبيعك برنامجاً جاهزاً، نحن نبني لك نظاماً يناسب طريقة عملك.</p>
        <p className="text-base">IBM Plex Sans Arabic — للنصوص: نساعدك على تحويل مشروعك إلى منظومة رقمية متكاملة. 0123456789</p>
        <p className="text-sm text-muted-foreground">نص ثانوي بحجم صغير للوصف والملاحظات.</p>
      </Section>

      <Section title="الأزرار">
        <div className="flex flex-wrap gap-3">
          <Button variant="fire">زر رئيسي</Button>
          <Button>أساسي</Button>
          <Button variant="secondary">ثانوي</Button>
          <Button variant="outline">محدد</Button>
          <Button variant="ghost">شفاف</Button>
          <Button variant="destructive">حذف</Button>
          <Button variant="link">رابط</Button>
          <Button variant="fire" size="lg">كبير</Button>
          <Button size="sm">صغير</Button>
          <Button disabled>معطّل</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>افتراضي</Badge><Badge variant="success">نشط</Badge><Badge variant="warning">ينتهي قريباً</Badge>
          <Badge variant="destructive">منتهٍ</Badge><Badge variant="info">قيد التفعيل</Badge><Badge variant="secondary">ملغى</Badge>
        </div>
      </Section>

      <Section title="النماذج">
        <Card className="max-w-xl">
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2"><Label htmlFor="ds-name">اسم المشروع</Label><Input id="ds-name" placeholder="مثال: مطعم الريف" /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="ds-phone">رقم الهاتف</Label><Input id="ds-phone" dir="ltr" className="text-left" placeholder="07XX XXX XXXX" /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="ds-gov">المحافظة</Label><Select id="ds-gov"><option>بغداد</option><option>البصرة</option><option>أربيل</option></Select></div>
            <div className="flex flex-col gap-2"><Label htmlFor="ds-err">حقل بخطأ</Label><Input id="ds-err" aria-invalid defaultValue="خطأ" /></div>
            <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="ds-notes">وصف الاحتياجات</Label><Textarea id="ds-notes" /></div>
          </CardContent>
        </Card>
      </Section>

      <Section title="البطاقات ولوحات التحكم">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard tone="fire" label="الإيرادات المحصّلة" value="12,500,000 د.ع" />
          <StatCard label="الاشتراكات النشطة" value="148" tone="success" />
          <StatCard label="تنتهي قريباً" value="9" tone="warning" />
          <StatCard label="صافي الربح" value="7,950,000 د.ع" hint="مثال توضيحي — ليس بيانات حقيقية" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>بطاقة خدمة</CardTitle><CardDescription>نظام POS مخصص لطريقة عمل محلك.</CardDescription></CardHeader>
            <CardContent className="text-sm text-muted-foreground">نصمم النظام بناءً على طبيعة عمل كل مشروع.</CardContent>
            <CardFooter><Button variant="fire" size="sm">اطلب عرض سعر</Button></CardFooter>
          </Card>
          <Card><CardContent className="flex flex-col gap-3 pt-6"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-24 w-full" /></CardContent></Card>
        </div>
        <EmptyState title="لا توجد مشاريع بعد" description="ابدأ بتسجيل أول مشروع زرته اليوم." action={<Button variant="fire" size="sm">مشروع جديد</Button>} />
      </Section>

      <Section title="المسافات والزوايا والظلال">
        <div className="flex flex-wrap items-end gap-4">
          {["sm", "md", "lg", "xl", "2xl"].map((r) => (
            <div key={r} className="flex size-20 items-center justify-center border border-border bg-card text-xs shadow-md" style={{ borderRadius: `var(--radius-${r})` }} dir="ltr">{r}</div>
          ))}
          <div className="flex size-20 items-center justify-center rounded-[var(--radius-lg)] bg-card text-xs glow">glow</div>
        </div>
        <p className="text-sm text-muted-foreground">مقياس المسافات يعتمد على 4px (Tailwind)، الزوايا 10/14/18/22/28px مطابقة للموقع الحالي.</p>
      </Section>
    </main>
  );
}
