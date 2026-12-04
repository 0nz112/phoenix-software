import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { FormMessage } from "@/components/auth/form-message";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ required?: string }> }) {
  const { required } = await searchParams;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">تغيير كلمة المرور</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {required ? <FormMessage error="تم إنشاء حسابك بكلمة مرور مؤقتة. يجب اختيار كلمة مرور جديدة قبل المتابعة." /> : null}
        <ChangePasswordForm />
      </CardContent>
    </Card>
  );
}
