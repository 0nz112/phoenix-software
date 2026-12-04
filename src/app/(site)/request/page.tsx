import type { Metadata } from "next";
import { BadgeCheck, Clock, MessageCircle, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { LeadForm } from "@/components/site/lead-form";
import { Reveal } from "@/components/site/motion";
import { getPublicSettings, getServices, whatsappLink } from "@/lib/site/data";

export const metadata: Metadata = { title: "اطلب نظامك الخاص", description: "أرسل تفاصيل مشروعك واحصل على استشارة وعرض سعر لنظام مصمم لك." };

export default async function RequestPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [{ service }, services, settings] = await Promise.all([searchParams, getServices(), getPublicSettings()]);
  const wa = whatsappLink(settings.contact?.whatsapp, "مرحباً، أريد طلب نظام من Phoenix");
  const preset = services.find((s) => s.name === service)?.name;
  return (
    <>
      <PageHero eyebrow="اطلب نظامك" title="لنبنِ النظام الذي يحتاجه مشروعك" lead="املأ النموذج التالي، وسيتواصل معك مستشار من Phoenix لفهم احتياجاتك وتقديم عرض مناسب." />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 lg:grid-cols-[1.6fr_1fr]">
        <Reveal className="rounded-[var(--radius-2xl)] border border-border bg-card p-6 sm:p-8">
          <LeadForm services={services.map((s) => ({ id: s.id, name: s.name }))} source="custom_request" defaultService={preset} />
        </Reveal>
        <aside className="grid content-start gap-4">
          {[
            { icon: Clock, t: "رد سريع", d: "نراجع كل طلب ونتواصل معك في أقرب وقت خلال أيام العمل." },
            { icon: BadgeCheck, t: "استشارة مجانية", d: "الجلسة الأولى لفهم مشروعك مجانية وبدون أي التزام." },
            { icon: ShieldCheck, t: "بياناتك بأمان", d: "لا نشارك معلوماتك مع أي جهة خارج Phoenix." },
          ].map(({ icon: Icon, t, d }, i) => (
            <Reveal key={t} delay={0.1 + i * 0.08} className="flex gap-4 rounded-[var(--radius-lg)] border border-border bg-card p-5">
              <Icon className="size-6 shrink-0 text-primary" />
              <div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
            </Reveal>
          ))}
          {wa ? (
            <Reveal delay={0.4}>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-success/30 bg-success/10 p-5 text-sm font-semibold text-success">
                <MessageCircle className="size-6" /> تفضّل الكتابة مباشرة؟ راسلنا على واتساب
              </a>
            </Reveal>
          ) : null}
        </aside>
      </div>
    </>
  );
}
