import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { MotionProvider } from "@/components/site/motion";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionProvider>
      <SiteHeader />
      <main id="main" className="min-h-dvh overflow-x-clip">{children}</main>
      <SiteFooter />
    </MotionProvider>
  );
}
