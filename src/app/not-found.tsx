import Link from "next/link";
import { PhoenixMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <PhoenixMark className="size-16 opacity-80" />
      <h1 className="font-display text-3xl font-bold">الصفحة غير موجودة</h1>
      <p className="text-muted-foreground">ربما تم نقلها أو أن الرابط غير صحيح.</p>
      <Button asChild variant="fire"><Link href="/">العودة للرئيسية</Link></Button>
    </main>
  );
}
