import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth/dal";
import { homeForRole } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "تسجيل الدخول", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeForRole(user.role));
  const { next, reset } = await searchParams;
  return (
    <>
      <h1 className="font-display text-2xl font-bold">مرحباً بعودتك</h1>
      <p className="mb-8 mt-2 text-sm text-muted-foreground">سجّل الدخول إلى حسابك في منصة Phoenix.</p>
      <LoginForm next={next} notice={reset ? "تم تغيير كلمة المرور بنجاح. سجّل الدخول الآن." : undefined} />
      <p className="mt-8 text-center text-xs text-muted-foreground">
        الحسابات تُنشأ من قبل إدارة Phoenix فقط. للحصول على حساب تواصل معنا.
      </p>
    </>
  );
}
