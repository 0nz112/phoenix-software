import type { Metadata } from "next";
import { AreaLayout } from "@/components/dashboard/area-layout";
import { PORTAL_NAV } from "@/components/dashboard/nav";

export const metadata: Metadata = { title: "بوابة العملاء", robots: { index: false } };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout roles={["customer"]} nav={PORTAL_NAV} areaLabel="بوابة العملاء">
      {children}
    </AreaLayout>
  );
}
