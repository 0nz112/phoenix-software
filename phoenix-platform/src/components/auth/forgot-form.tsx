"use client";
import { useActionState } from "react";
import { requestPasswordResetAction } from "@/app/(auth)/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordResetAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <FormMessage error={state?.error} success={state?.success} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="identifier">البريد الإلكتروني أو اسم المستخدم</Label>
        <Input id="identifier" name="identifier" dir="ltr" className="text-left" autoComplete="username" required />
      </div>
      <SubmitButton variant="fire" size="lg" className="w-full">إرسال رابط إعادة التعيين</SubmitButton>
    </form>
  );
}
