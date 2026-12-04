import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/page-hero";
import { ServiceCard } from "@/components/site/sections";
import { Reveal } from "@/components/site/motion";
import { getServices } from "@/lib/site/data";

export const metadata: Metadata = {
  title: "حلولنا",
  description: "أنظمة محاسبة وإدارة محلات ونقاط بيع ومخازن ومطاعم ومنيو QR وموارد بشرية ومواقع ومتاجر وحجوزات وCRM وأنظمة مخصصة.",
};

export default async function ServicesPage() {
  const services = await getServices();
  const groups = [
    { key: "featured", title: "الأكثر طلباً", items: services.filter((s) => s.is_featured) },
    { key: "rest", title: "حلول أخرى", items: services.filter((s) => !s.is_featured) },
  ].filter((g) => g.items.length);

  return (
    <>
      <PageHero eyebrow="حلولنا" title="اختر النظام الذي يناسب مشروعك" lead="كل حل قابل للتخصيص حسب طريقة عملك، ويمكن ربط أكثر من نظام معاً في منظومة واحدة." />
      <div className="mx-auto max-w-7xl px-5 pb-24">
        {groups.map((g) => (
          <section key={g.key} className="mb-16">
            <h2 className="mb-6 font-display text-xl font-bold">{g.title}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {g.items.map((s, i) => <ServiceCard key={s.id} service={s} index={i} />)}
            </div>
          </section>
        ))}
        {!services.length ? <p className="text-center text-muted-foreground">تتم إضافة الحلول حالياً.</p> : null}
        <Reveal className="rounded-[var(--radius-2xl)] border border-border bg-card p-8 text-center sm:p-12">
          <h2 className="font-display text-2xl font-bold">لم تجد ما تبحث عنه؟</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">نبني أنظمة مخصصة بالكامل لأي نوع من المشاريع. أخبرنا بفكرتك ونحولها إلى نظام يعمل.</p>
          <Button asChild variant="fire" size="lg" className="mt-6"><Link href="/request">اطلب نظاماً مخصصاً <ArrowLeft /></Link></Button>
        </Reveal>
      </div>
    </>
  );
}
