import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, FileText, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal, RevealText } from "@/components/site/motion";
import { MockFor } from "@/components/site/mocks";
import { ServiceIcon } from "@/components/site/icons";
import { LeadForm } from "@/components/site/lead-form";
import { PricingSwitch } from "@/components/site/pricing-switch";
import { SectionHeading, ServiceCard } from "@/components/site/sections";
import { getPlans, getPublicSettings, getService, getServices, whatsappLink } from "@/lib/site/data";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await getService(decodeURIComponent(slug));
  if (!s) return { title: "غير موجود" };
  return { title: s.name, description: s.tagline ?? s.description?.slice(0, 160) ?? undefined, openGraph: { title: s.name, description: s.tagline ?? undefined } };
}

/** Only YouTube/Vimeo embeds are rendered; any other URL is shown as a plain link. */
function embedUrl(url: string | null) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    if (u.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed${u.pathname}`;
    if (/(^|\.)vimeo\.com$/.test(u.hostname) && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname}`;
  } catch {}
  return null;
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = await getService(decodeURIComponent(slug));
  if (!service) notFound();
  const [plans, all, settings] = await Promise.all([getPlans(service.id), getServices(), getPublicSettings()]);
  const wa = whatsappLink(settings.contact?.whatsapp, `مرحباً، أريد عرض سعر لـ ${service.name}`);
  const video = embedUrl(service.video_url);
  const related = all.filter((s) => s.id !== service.id && s.category === service.category).concat(all.filter((s) => s.id !== service.id && s.category !== service.category)).slice(0, 4);

  return (
    <>
      <section className="relative overflow-hidden pt-32 pb-16 sm:pt-40">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,var(--glow),transparent_55%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <nav aria-label="مسار التصفح" className="mb-6 text-xs text-muted-foreground">
              <Link href="/" className="hover:text-foreground">الرئيسية</Link> / <Link href="/services" className="hover:text-foreground">حلولنا</Link> / <span className="text-foreground">{service.name}</span>
            </nav>
            <Reveal><span className="grid size-14 place-items-center rounded-2xl bg-fire text-white shadow-[0_16px_40px_-12px_var(--glow)]"><ServiceIcon name={service.icon} className="size-7" /></span></Reveal>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-tight sm:text-5xl"><RevealText text={service.name} /></h1>
            {service.tagline ? <Reveal delay={0.15}><p className="mt-4 text-lg text-primary">{service.tagline}</p></Reveal> : null}
            {service.description ? <Reveal delay={0.25}><p className="mt-4 leading-relaxed text-muted-foreground">{service.description}</p></Reveal> : null}
            <Reveal delay={0.35} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="fire" size="lg"><a href="#order">اطلب هذا النظام <ArrowLeft /></a></Button>
              {wa ? (
                <Button asChild variant="outline" size="lg"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle /> اطلب عرض سعر</a></Button>
              ) : (
                <Button asChild variant="outline" size="lg"><a href="#order"><FileText /> اطلب عرض سعر</a></Button>
              )}
            </Reveal>
          </div>
          <Reveal delay={0.2}><MockFor category={service.category} /></Reveal>
        </div>
      </section>

      {service.features.length ? (
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5">
            <SectionHeading eyebrow="المميزات" title={`ماذا يقدم لك ${service.name}؟`} />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {service.features.map((f, i) => (
                <Reveal as="li" key={f} delay={i * 0.04} className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-border bg-card p-5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success/15 text-success"><Check className="size-4" /></span>
                    <span className="text-sm leading-relaxed">{f}</span>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {video ? (
        <section className="py-10">
          <Reveal className="mx-auto max-w-4xl px-5">
            <div className="aspect-video overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card">
              <iframe src={video} title={`فيديو تعريفي — ${service.name}`} className="size-full" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
            </div>
          </Reveal>
        </section>
      ) : null}

      {plans.length ? (
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5">
            <SectionHeading eyebrow="الأسعار" title="باقات هذا النظام" />
            <PricingSwitch plans={plans} showProduct={false} />
          </div>
        </section>
      ) : null}

      <section id="order" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-5">
          <SectionHeading eyebrow="اطلب الآن" title={`اطلب ${service.name}`} lead={plans.length ? undefined : "السعر يعتمد على حجم مشروعك وعدد الفروع والمستخدمين. أرسل تفاصيلك ونرسل لك عرض سعر واضحاً."} />
          <Reveal className="rounded-[var(--radius-2xl)] border border-border bg-card p-6 sm:p-8">
            <LeadForm services={all.map((s) => ({ id: s.id, name: s.name }))} source="service_page" defaultService={service.name} productId={service.id} compact />
          </Reveal>
        </div>
      </section>

      {related.length ? (
        <section className="border-t border-border py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5">
            <h2 className="mb-6 font-display text-xl font-bold">حلول قد تهمك أيضاً</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.map((s, i) => <ServiceCard key={s.id} service={s} index={i} />)}</div>
          </div>
        </section>
      ) : null}
    </>
  );
}
