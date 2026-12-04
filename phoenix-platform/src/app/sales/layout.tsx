import type { Metadata } from "next";
import { AreaLayout } from "@/components/dashboard/area-layout";
import { SALES_NAV } from "@/components/dashboard/nav";

export const metadata: Metadata = { title: "بوابة المبيعات", robots: { index: false } };

export default function SalesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout roles={["sales_rep", "sales_manager"]} nav={SALES_NAV} areaLabel="بوابة المروجين">
      {children}
    </AreaLayout>
  );
}
