import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LogOut } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { PhoenixLogo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { requireUser } from "@/lib/auth/dal";
import { homeForRole } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "حسابي", robots: { index: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser({ allowPasswordChange: true });
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <PhoenixLogo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {!user.must_change_password ? (
              <Link href={homeForRole(user.role)} className="flex items-center gap-1 rounded-md px-3 py-2 text-sm hover:bg-muted">
                <ArrowRight className="size-4" /> لوحة التحكم
              </Link>
            ) : null}
            <form action={logoutAction}>
              <Button variant="ghost" size="icon" type="submit" aria-label="تسجيل الخروج" title="تسجيل الخروج"><LogOut /></Button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
