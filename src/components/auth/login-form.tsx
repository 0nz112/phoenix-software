"use client";
import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/(auth)/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "./form-message";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage error={state?.error} success={!state?.error ? notice : undefined} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="identifier">البريد الإلكتروني أو اسم المستخدم</Label>
        <Input id="identifier" name="identifier" autoComplete="username" dir="ltr" className="text-left" required autoFocus defaultValue={state?.values?.identifier} key={state?.values?.identifier} />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">كلمة المرور</Label>
          <Link href="/forgot-password" className="text-xs text-primary hover:underline">نسيت كلمة المرور؟</Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      <SubmitButton variant="fire" size="lg" className="w-full">تسجيل الدخول</SubmitButton>
    </form>
  );
}
