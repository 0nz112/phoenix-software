"use client";
import { useActionState } from "react";
import { changePasswordAction } from "@/app/(auth)/actions";
import { Label } from "@/components/ui/label";
import { FormMessage } from "./form-message";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <FormMessage error={state?.error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="current">كلمة المرور الحالية</Label>
        <PasswordInput id="current" name="current" autoComplete="current-password" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">كلمة المرور الجديدة</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required />
        <p className="text-xs text-muted-foreground">8 أحرف على الأقل، تحتوي حرفاً ورقماً. سيتم تسجيل خروج أجهزتك الأخرى.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">تأكيد كلمة المرور الجديدة</Label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </div>
      <SubmitButton variant="fire" className="w-full sm:w-auto">حفظ كلمة المرور</SubmitButton>
    </form>
  );
}
