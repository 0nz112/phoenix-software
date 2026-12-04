import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata: Metadata = { title: "استعادة كلمة المرور", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-2xl font-bold">استعادة كلمة المرور</h1>
      <p className="mb-8 mt-2 text-sm text-muted-foreground">أدخل بريدك أو اسم المستخدم وسنرسل لك رابطاً لإعادة التعيين.</p>
      <ForgotForm />
      <Link href="/login" className="mt-6 text-center text-sm text-primary hover:underline">العودة لتسجيل الدخول</Link>
    </>
  );
}
