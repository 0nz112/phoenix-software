"use client";

import { InstallBanner } from "@/components/pwa/pwa";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  BarChart3, Bell, Boxes, ChevronsLeft, Inbox, LayoutDashboard, LifeBuoy, LogOut, Menu, PlusCircle, Receipt,
  RefreshCcw, Settings, ShieldCheck, Store, UserCircle, UserPlus, Users, Wallet, X, Contact, History, FileSpreadsheet, HandCoins, Target,
} from "lucide-react";
import { PhoenixLogo, PhoenixMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/app/(auth)/actions";
import type { NavSection } from "./nav";

const ICONS = {
  BarChart3, Boxes, Inbox, LayoutDashboard, LifeBuoy, PlusCircle, Receipt, RefreshCcw, Settings, ShieldCheck, Store,
  UserPlus, Users, Wallet, Contact, History, FileSpreadsheet, HandCoins, Target,
} as const;

const COLLAPSE_KEY = "phx-sidebar-collapsed";
const subscribeStorage = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("phx-sidebar", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("phx-sidebar", cb);
  };
};

export function DashboardShell({
  nav,
  areaLabel,
  user,
  unread,
  children,
}: {
  nav: NavSection[];
  areaLabel: string;
  user: { full_name: string; roleLabel: string };
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(
    subscribeStorage,
    () => localStorage.getItem(COLLAPSE_KEY) === "1",
    () => false,
  );
  // The drawer remembers the path it was opened on, so navigating closes it automatically.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const mobileOpen = openedOn === pathname;
  const setMobileOpen = (open: boolean) => setOpenedOn(open ? pathname : null);

  const toggleCollapsed = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new Event("phx-sidebar"));
  };

  const sidebar = (isMobile: boolean) => (
    <nav aria-label="القائمة الرئيسية" className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      {nav.map((section, i) => (
        <div key={i} className="mb-2">
          {section.title && (!collapsed || isMobile) ? (
            <p className="px-3 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{section.title}</p>
          ) : null}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const Icon = ICONS[item.icon as keyof typeof ICONS] ?? LayoutDashboard;
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const compact = collapsed && !isMobile;
              const content = (
                <>
                  <Icon className="size-[18px] shrink-0" />
                  {!compact ? <span className="truncate">{item.label}</span> : null}
                  {!compact && item.soon ? (
                    <span className="ms-auto rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">قريباً</span>
                  ) : null}
                </>
              );
              const cls = cn(
                "group relative flex h-10 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm transition-colors",
                compact && "justify-center px-0",
                active ? "bg-primary/12 font-semibold text-primary" : "text-sidebar-foreground/80 hover:bg-muted hover:text-foreground",
                item.soon && "cursor-not-allowed opacity-50 hover:bg-transparent",
              );
              return (
                <li key={item.href}>
                  {item.soon ? (
                    <span className={cls} aria-disabled title={`${item.label} — ضمن المراحل القادمة`}>{content}</span>
                  ) : (
                    <Link href={item.href} className={cls} aria-current={active ? "page" : undefined} title={compact ? item.label : undefined}>
                      {active ? <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-fire" /> : null}
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-e border-sidebar-border bg-sidebar transition-[width] duration-300 ease-[var(--ease-phoenix)] lg:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <div className={cn("flex h-16 items-center border-b border-sidebar-border px-4", collapsed && "justify-center px-0")}>
          <Link href="/" aria-label="PHOENIX">{collapsed ? <PhoenixMark className="size-8" /> : <PhoenixLogo />}</Link>
        </div>
        <div className="flex-1 overflow-hidden">{sidebar(false)}</div>
        <button
          onClick={toggleCollapsed}
          className="m-3 flex h-9 items-center justify-center gap-2 rounded-[var(--radius-sm)] text-xs text-muted-foreground hover:bg-muted"
          aria-label={collapsed ? "توسيع القائمة" : "طي القائمة"}
        >
          <ChevronsLeft className={cn("size-4 transition-transform", !collapsed && "rotate-180")} />
          {!collapsed ? "طي القائمة" : null}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-sidebar shadow-lg animate-rise">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <PhoenixLogo />
              <Button variant="ghost" size="icon-sm" onClick={() => setMobileOpen(false)} aria-label="إغلاق القائمة"><X /></Button>
            </div>
            {sidebar(true)}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-xl sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="فتح القائمة"><Menu /></Button>
          <p className="truncate font-display text-sm font-semibold text-muted-foreground">{areaLabel}</p>
          <div className="ms-auto flex items-center gap-1">
            <ThemeToggle />
            <Button asChild variant="ghost" size="icon" className="relative" aria-label={`الإشعارات (${unread} غير مقروءة)`} title="الإشعارات">
              <Link href="/account/notifications">
              <Bell />
              {unread > 0 ? (
                <span className="absolute end-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
              </Link>
            </Button>
            <Link href="/account" className="hidden items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 hover:bg-muted sm:flex">
              <UserCircle className="size-7 text-muted-foreground" />
              <span className="flex flex-col leading-tight">
                <span className="max-w-36 truncate text-sm font-semibold">{user.full_name}</span>
                <span className="text-[11px] text-muted-foreground">{user.roleLabel}</span>
              </span>
            </Link>
            <form action={logoutAction}>
              <Button variant="ghost" size="icon" type="submit" aria-label="تسجيل الخروج" title="تسجيل الخروج"><LogOut /></Button>
            </form>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:py-8"><div key={pathname} className="animate-page-in">{children}</div></main>
        <InstallBanner />
      </div>
    </div>
  );
}
