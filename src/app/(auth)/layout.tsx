import Link from "next/link";
import { PhoenixLogo, PhoenixMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <main id="main" className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="الصفحة الرئيسية"><PhoenixLogo /></Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-rise">{children}</div>
        <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} PHOENIX — جميع الحقوق محفوظة</p>
      </main>

      <aside className="relative hidden overflow-hidden bg-screen text-screen-foreground lg:flex lg:flex-col lg:justify-end">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_115%,rgba(255,90,31,.45),transparent_60%)]" />
        <div className="surface-grid absolute inset-0 opacity-40" />
        <PhoenixMark className="absolute left-1/2 top-[38%] size-[46%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_30px_80px_rgba(255,90,31,.45)] animate-ember" />
        <div className="relative p-12">
          <p className="mb-3 text-sm text-[#A8927F]">منصة Phoenix للأعمال</p>
          <h2 className="font-display text-3xl font-bold leading-snug">
            مشروعك يستحق نظاماً
            <br />
            <span className="text-fire">صُمم خصيصاً له.</span>
          </h2>
        </div>
      </aside>
    </div>
  );
}
