"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { PhoenixLogo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "الرئيسية" },
  { href: "/services", label: "حلولنا" },
  { href: "/pricing", label: "الباقات" },
  { href: "/#how", label: "كيف نعمل" },
  { href: "/join", label: "انضم إلى الفريق" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-[background,border-color,backdrop-filter] duration-300",
        scrolled || open ? "border-b border-border bg-background/80 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-[72px] sm:px-6">
        <Link href="/" aria-label="PHOENIX — الرئيسية"><PhoenixLogo /></Link>
        <nav aria-label="التنقل الرئيسي" className="ms-6 hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => {
            const active = l.href === pathname || (l.href !== "/" && !l.href.includes("#") && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-full px-3.5 py-2 text-sm transition-colors hover:text-foreground",
                  active ? "bg-muted font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ms-auto flex items-center gap-1.5">
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">دخول</Link></Button>
          <Button asChild variant="fire" size="sm" className="hidden sm:inline-flex"><Link href="/request">اطلب نظامك</Link></Button>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-expanded={open} aria-controls="mobile-nav"
            aria-label={open ? "إغلاق القائمة" : "فتح القائمة"} onClick={() => setOpenedOn(open ? null : pathname)}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      <AnimatePresence>
        {open ? (
          <motion.nav
            id="mobile-nav"
            aria-label="قائمة الهاتف"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden border-t border-border lg:hidden"
          >
            <ul className="flex flex-col gap-1 px-4 py-4">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={() => setOpenedOn(null)} className="block rounded-[var(--radius-md)] px-4 py-3 text-base hover:bg-muted">{l.label}</Link>
                </li>
              ))}
              <li className="mt-2 grid grid-cols-2 gap-2">
                <Button asChild variant="outline"><Link href="/login">تسجيل الدخول</Link></Button>
                <Button asChild variant="fire"><Link href="/request">اطلب نظامك</Link></Button>
              </li>
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
