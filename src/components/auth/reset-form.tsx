"use client";
import { useActionState } from "react";
import { resetPasswordAction } from "@/app/(auth)/actions";
import { Label } from "@/components/ui/label";
import { FormMessage } from "./form-message";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <FormMessage error={state?.error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">كلمة المرور الجديدة</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required />
        <p className="text-xs text-muted-foreground">8 أحرف على الأقل، تحتوي حرفاً ورقماً.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">تأكيد كلمة المرور</Label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </div>
      <SubmitButton variant="fire" size="lg" className="w-full">حفظ كلمة المرور</SubmitButton>
    </form>
  );
}
