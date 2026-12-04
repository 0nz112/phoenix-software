import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "لا تملك صلاحية", robots: { index: false } };

export default function ForbiddenPage() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <ShieldAlert className="size-14 text-primary" />
      <h1 className="font-display text-2xl font-bold">لا تملك صلاحية الوصول لهذه الصفحة</h1>
      <p className="max-w-md text-muted-foreground">إذا كنت تعتقد أن هذا خطأ، تواصل مع إدارة Phoenix.</p>
      <Button asChild variant="outline"><Link href="/login">العودة</Link></Button>
    </main>
  );
}
