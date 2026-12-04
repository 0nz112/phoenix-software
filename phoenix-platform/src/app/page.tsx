import Link from "next/link";
import { PhoenixLogo, PhoenixMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";

// Phase 1 placeholder of the corporate website. The full marketing site is built in Phase 2.
export default function Home() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,var(--glow),transparent_60%)]" />
      <div className="surface-grid pointer-events-none absolute inset-0 opacity-50" />
      <header className="relative mx-auto flex h-20 max-w-6xl items-center justify-between px-5">
        <PhoenixLogo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="outline" size="sm"><Link href="/login">تسجيل الدخول</Link></Button>
        </div>
      </header>
      <main id="main" className="relative mx-auto flex max-w-4xl flex-col items-center px-5 pb-24 pt-10 text-center sm:pt-16">
        <PhoenixMark className="size-24 animate-ember drop-shadow-[0_20px_60px_rgba(255,90,31,.45)] sm:size-32" />
        <h1 className="mt-8 font-display text-4xl font-extrabold leading-tight sm:text-6xl animate-rise">
          مشروعك يستحق نظاماً
          <br />
          <span className="text-fire">صُمم خصيصاً له.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg animate-rise [animation-delay:120ms]">
          نساعدك على تحويل مشروعك إلى منظومة رقمية متكاملة، من المحاسبة والإدارة إلى المبيعات والمتابعة، مع أنظمة تعمل
          أونلاين وتتطور مع نمو أعمالك.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row animate-rise [animation-delay:220ms]">
          <Button variant="fire" size="lg">اكتشف حلولنا</Button>
          <Button variant="secondary" size="lg">اطلب نظامك الخاص</Button>
          <Button variant="ghost" size="lg">انضم إلى فريق Phoenix</Button>
        </div>
        <p className="mt-16 text-xs text-muted-foreground">الموقع التسويقي الكامل قيد البناء (المرحلة الثانية).</p>
      </main>
    </div>
  );
}
