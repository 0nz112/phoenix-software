import Link from "next/link";
import {
  ArrowLeft, BadgeCheck, Cloud, Cog, Gauge, Handshake, Headphones, LineChart, Lock, Rocket, Smartphone, Sparkles,
  ClipboardList, MessagesSquare, PenTool, Code2, TestTube2, GraduationCap, LifeBuoy, Wallet, Users, MapPin, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoenixMark } from "@/components/brand/logo";
import { Counter, Float, Magnetic, Parallax, Reveal, RevealText } from "@/components/site/motion";
import { DashboardMock, PhoneMenuMock, Toast } from "@/components/site/mocks";
import { QuoteFallback, SectionHeading, ServiceCard } from "@/components/site/sections";
import { PricingSwitch } from "@/components/site/pricing-switch";
import { LeadForm } from "@/components/site/lead-form";
import { getPlans, getPublicSettings, getServices, whatsappLink } from "@/lib/site/data";

const WHY = [
  { icon: PenTool, t: "مصمم لطريقة عملك", d: "نبدأ من دراسة سير العمل لديك، ثم نبني النظام حوله لا العكس." },
  { icon: Cloud, t: "يعمل أونلاين", d: "ادخل لنظامك من أي مكان ومن أي جهاز، وبياناتك محفوظة بنسخ احتياطية." },
  { icon: Smartphone, t: "على الموبايل والحاسوب", d: "واجهات متجاوبة تعمل بسلاسة على الهاتف والتابلت والحاسوب." },
  { icon: Lock, t: "أمان وصلاحيات", d: "صلاحيات دقيقة لكل موظف وسجل كامل لكل عملية تتم في النظام." },
  { icon: LineChart, t: "تقارير لحظية", d: "اعرف أرباحك ومبيعاتك ومخزونك في أي لحظة بتقارير واضحة قابلة للتصدير." },
  { icon: Gauge, t: "سرعة في الأداء", d: "أنظمة خفيفة وسريعة حتى مع نمو البيانات وكثرة المستخدمين." },
  { icon: Cog, t: "يتطور معك", d: "أضف وحدات وفروعاً ومستخدمين جدداً كلما توسع مشروعك." },
  { icon: GraduationCap, t: "تدريب فريقك", d: "ندرّب موظفيك على استخدام النظام حتى يعملوا عليه بثقة." },
  { icon: Headphones, t: "دعم فني قريب", d: "فريق دعم عراقي يتكلم لغتك ويتابع معك بعد التسليم." },
  { icon: Handshake, t: "شراكة طويلة", d: "نعتبر نجاح مشروعك نجاحاً لنا، ونبقى معك في كل مرحلة." },
];

const STEPS = [
  { icon: MessagesSquare, t: "نسمع منك", d: "جلسة تعارف نفهم فيها مشروعك وأهدافك." },
  { icon: ClipboardList, t: "ندرس سير العمل", d: "نحلل العمليات اليومية ونحدد نقاط التحسين." },
  { icon: PenTool, t: "نصمم الحل", d: "نقترح هيكل النظام والشاشات المناسبة لك." },
  { icon: Wallet, t: "عرض واضح", d: "عرض سعر مفصل ومدة تنفيذ محددة بلا مفاجآت." },
  { icon: Code2, t: "نبني النظام", d: "تطوير على مراحل مع عرض التقدم عليك أولاً بأول." },
  { icon: TestTube2, t: "نختبر معك", d: "تجربة فعلية على بياناتك قبل الإطلاق." },
  { icon: Rocket, t: "نطلق ونُدرّب", d: "تشغيل النظام وتدريب فريقك على استخدامه." },
  { icon: LifeBuoy, t: "نتابع ونطوّر", d: "دعم مستمر وتحديثات تواكب نمو مشروعك." },
];

export default async function Home() {
  const [services, plans, settings] = await Promise.all([getServices(), getPlans(), getPublicSettings()]);
  const wa = whatsappLink(settings.contact?.whatsapp, "مرحباً، أريد الاستفسار عن أنظمة Phoenix");

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden pt-28 pb-20 sm:pt-36 sm:pb-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_0%,var(--glow),transparent_55%)]" />
        <div className="surface-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" /> أنظمة رقمية مصممة لمشاريع العراق
              </span>
            </Reveal>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.15] sm:text-6xl">
              <RevealText text="مشروعك يستحق نظاماً" />
              <span className="block text-fire"><RevealText text="صُمم خصيصاً له." delay={0.25} /></span>
            </h1>
            <Reveal delay={0.4}>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
                نساعدك على تحويل مشروعك إلى منظومة رقمية متكاملة، من المحاسبة والإدارة إلى المبيعات والمتابعة، مع أنظمة تعمل أونلاين وتتطور مع نمو أعمالك.
              </p>
            </Reveal>
            <Reveal delay={0.5} className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Magnetic><Button asChild variant="fire" size="lg" className="w-full sm:w-auto"><Link href="/services">اكتشف حلولنا <ArrowLeft /></Link></Button></Magnetic>
              <Button asChild variant="outline" size="lg"><Link href="/request">اطلب نظامك الخاص</Link></Button>
              <Button asChild variant="ghost" size="lg"><Link href="/join">انضم إلى فريق Phoenix</Link></Button>
            </Reveal>
            <Reveal delay={0.6} className="mt-12 grid max-w-md grid-cols-3 gap-4 border-t border-border pt-6">
              <div><p className="font-display text-3xl font-extrabold text-fire"><Counter to={services.length} /></p><p className="text-xs text-muted-foreground">حلاً رقمياً</p></div>
              <div><p className="font-display text-3xl font-extrabold text-fire"><Counter to={8} /></p><p className="text-xs text-muted-foreground">خطوات واضحة للتنفيذ</p></div>
              <div><p className="font-display text-3xl font-extrabold text-fire"><Counter to={100} suffix="%" /></p><p className="text-xs text-muted-foreground">عربي وبالدينار العراقي</p></div>
            </Reveal>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <Parallax speed={0.08}>
              <Reveal delay={0.3}><DashboardMock /></Reveal>
            </Parallax>
            <Float delay={0.2} className="absolute -top-6 -left-4 hidden sm:block"><Toast title="تم تسجيل دفعة" body="اشتراك شهري — مدفوع" tone="success" /></Float>
            <Float delay={1.1} className="absolute -bottom-8 left-10 hidden sm:block"><Toast title="طلب جديد" body="نظام مطعم — بغداد" /></Float>
            <Float delay={0.6} distance={14} className="absolute -right-6 -bottom-14 hidden w-40 lg:block"><PhoneMenuMock /></Float>
          </div>
        </div>
      </section>

      {/* MANIFESTO */}
      <section className="relative border-y border-border bg-card/40 py-20 sm:py-28">
        <div className="mx-auto max-w-4xl px-5 text-center">
          <Reveal><PhoenixMark className="mx-auto mb-6 size-12 animate-ember" /></Reveal>
          <h2 className="font-display text-3xl font-extrabold leading-snug text-balance sm:text-5xl">
            <RevealText text="نحن لا نبيعك برنامجاً جاهزاً،" />
            <span className="block text-fire"><RevealText text="نحن نبني لك نظاماً يناسب طريقة عملك." delay={0.2} /></span>
          </h2>
          <Reveal delay={0.35}>
            <p className="mx-auto mt-6 max-w-2xl text-muted-foreground sm:text-lg">
              كل مشروع له تفاصيله الخاصة. لذلك نبدأ بفهم طريقة عملك اليومية، ثم نصمم النظام الذي يختصر وقتك ويضبط حساباتك ويمنحك رؤية واضحة لأعمالك.
            </p>
          </Reveal>
        </div>
      </section>

      {/* WHY */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5">
          <SectionHeading eyebrow="لماذا Phoenix" title={<>عشرة أسباب تجعل <span className="text-fire">Phoenix</span> شريكك الرقمي</>} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WHY.map(({ icon: Icon, t, d }, i) => (
              <Reveal key={t} delay={i * 0.04} className="h-full">
                <div className="group h-full rounded-[var(--radius-lg)] border border-border bg-card p-5 transition-colors hover:border-primary/40">
                  <Icon className="mb-4 size-6 text-primary transition-transform group-hover:scale-110" />
                  <h3 className="font-semibold">{t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="relative py-20 sm:py-28">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-full bg-[radial-gradient(ellipse_at_50%_50%,var(--glow),transparent_65%)] opacity-40" />
        <div className="relative mx-auto max-w-7xl px-5">
          <SectionHeading eyebrow="حلولنا" title="حلول رقمية لكل نوع من المشاريع" lead="اختر النظام الأقرب لمشروعك، أو اطلب نظاماً مخصصاً يُبنى من الصفر حسب احتياجاتك." />
          {services.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((s, i) => <ServiceCard key={s.id} service={s} index={i} />)}
            </div>
          ) : (
            <p className="text-center text-muted-foreground">تتم إضافة الحلول حالياً.</p>
          )}
        </div>
      </section>

      {/* HOW */}
      <section id="how" className="scroll-mt-24 border-y border-border bg-card/40 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5">
          <SectionHeading eyebrow="كيف نعمل" title="من الفكرة إلى نظام يعمل في ثماني خطوات" />
          <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, t, d }, i) => (
              <Reveal as="li" key={t} delay={i * 0.06} className="relative h-full rounded-[var(--radius-lg)] border border-border bg-background p-5">
                  <span className="absolute top-4 left-4 font-display text-4xl font-extrabold text-primary/15">{String(i + 1).padStart(2, "0")}</span>
                  <span className="mb-4 grid size-11 place-items-center rounded-xl bg-fire text-white"><Icon className="size-5" /></span>
                  <h3 className="font-semibold">{t}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5">
          <SectionHeading eyebrow="الباقات" title="باقات مرنة تناسب حجم مشروعك" lead="ادفع شهرياً أو سنوياً، وأضف ما تحتاجه من وحدات عند توسع أعمالك." />
          {plans.length ? (
            <>
              <PricingSwitch plans={plans.filter((p) => p.is_featured).length >= 3 ? plans.filter((p) => p.is_featured).slice(0, 6) : plans.slice(0, 6)} />
              <div className="mt-10 text-center"><Button asChild variant="outline"><Link href="/pricing">كل الباقات <ArrowLeft /></Link></Button></div>
            </>
          ) : (
            <QuoteFallback whatsapp={wa} />
          )}
        </div>
      </section>

      {/* JOIN BAND */}
      <section className="px-5 py-10">
        <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[var(--radius-2xl)] bg-fire p-8 text-white sm:p-14">
          <PhoenixMark className="pointer-events-none absolute -bottom-16 -left-10 size-72 opacity-15 brightness-0 invert" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">كن جزءاً من Phoenix وابنِ دخلك من خلال الحلول الرقمية.</h2>
              <p className="mt-4 max-w-xl text-white/85">انضم إلى فريق المندوبين الميدانيين، وتعرّف على أصحاب المشاريع في منطقتك، واحصل على عمولة عن كل اشتراك وتجديد.</p>
              <Button asChild size="lg" className="mt-7 bg-white text-[#c2410c] hover:bg-white/90"><Link href="/join">قدّم طلب الانضمام <ArrowLeft /></Link></Button>
            </div>
            <ul className="grid gap-3 text-sm">
              {[[Wallet, "عمولات على الاشتراكات والتجديدات"], [TrendingUp, "دخل يتطور مع أدائك"], [MapPin, "اعمل في محافظتك ومنطقتك"], [Users, "تدريب ومتابعة من فريق Phoenix"]].map(([Icon, t]) => {
                const I = Icon as typeof Wallet;
                return <li key={t as string} className="flex items-center gap-3 rounded-xl bg-white/12 px-4 py-3 backdrop-blur"><I className="size-5" />{t as string}</li>;
              })}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* REQUEST */}
      <section id="request" className="py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionHeading center={false} eyebrow="اطلب نظامك" title="أخبرنا عن مشروعك" lead="املأ النموذج وسيتواصل معك أحد مستشارينا لمناقشة احتياجاتك وتقديم عرض مناسب." className="mb-8" />
            <ul className="grid gap-3 text-sm">
              {["استشارة أولى مجانية", "عرض سعر مفصّل وواضح", "مدة تنفيذ محددة مسبقاً"].map((t) => (
                <li key={t} className="flex items-center gap-2"><BadgeCheck className="size-5 text-success" />{t}</li>
              ))}
            </ul>
          </div>
          <Reveal className="rounded-[var(--radius-2xl)] border border-border bg-card p-6 sm:p-8">
            <LeadForm services={services.map((s) => ({ id: s.id, name: s.name }))} source="website" />
          </Reveal>
        </div>
      </section>
    </>
  );
}
