import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = { title: "تعيين كلمة مرور جديدة", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <>
        <h1 className="font-display text-2xl font-bold">رابط غير صالح</h1>
        <Link href="/forgot-password" className="mt-4 text-primary hover:underline">اطلب رابطاً جديداً</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-2xl font-bold">تعيين كلمة مرور جديدة</h1>
      <p className="mb-8 mt-2 text-sm text-muted-foreground">اختر كلمة مرور قوية لم تستخدمها سابقاً.</p>
      <ResetForm token={token} />
    </>
  );
}
