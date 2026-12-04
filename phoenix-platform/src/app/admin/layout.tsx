import type { Metadata } from "next";
import { AreaLayout } from "@/components/dashboard/area-layout";
import { ADMIN_NAV } from "@/components/dashboard/nav";

export const metadata: Metadata = { title: "لوحة الإدارة", robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout roles={["super_admin", "admin"]} nav={ADMIN_NAV} areaLabel="لوحة إدارة الشركة">
      {children}
    </AreaLayout>
  );
}
