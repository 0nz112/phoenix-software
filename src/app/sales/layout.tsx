import type { Metadata } from "next";
import { AreaLayout } from "@/components/dashboard/area-layout";
import { SALES_MANAGER_NAV, SALES_NAV } from "@/components/dashboard/nav";
import { getCurrentUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "بوابة المبيعات", robots: { index: false } };

export default async function SalesLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <AreaLayout roles={["sales_rep", "sales_manager"]} nav={user?.role === "sales_manager" ? SALES_MANAGER_NAV : SALES_NAV} areaLabel="بوابة المروجين">
      {children}
    </AreaLayout>
  );
}
