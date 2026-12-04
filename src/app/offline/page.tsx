import type { Metadata } from "next";
import { PhoenixMark } from "@/components/brand/logo";
import { RetryButton } from "./retry";

export const metadata: Metadata = { title: "لا يوجد اتصال", robots: { index: false } };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <PhoenixMark className="mx-auto size-16 animate-pulse motion-reduce:animate-none" />
        <h1 className="mt-6 font-display text-2xl font-bold">لا يوجد اتصال بالإنترنت</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          تحقق من الشبكة ثم أعد المحاولة. بيانات الحسابات والاشتراكات لا تُحفظ على الجهاز حفاظاً على خصوصيتك، لذا تحتاج اتصالاً لعرضها.
        </p>
        <RetryButton />
      </div>
    </main>
  );
}
