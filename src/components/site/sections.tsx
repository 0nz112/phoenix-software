import Link from "next/link";
import { ArrowLeft, Check, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatMoney } from "@/lib/utils";
import type { Plan, Service } from "@/lib/site/data";
import { ServiceIcon } from "./icons";
import { Reveal } from "./motion";

export function SectionHeading({ eyebrow, title, lead, className, center = true }: { eyebrow?: string; title: React.ReactNode; lead?: string; className?: string; center?: boolean }) {
  return (
    <Reveal className={cn("mb-10 max-w-2xl sm:mb-14", center && "mx-auto text-center", className)}>
      {eyebrow ? <span className="mb-3 inline-block rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{eyebrow}</span> : null}
      <h2 className="font-display text-3xl font-extrabold leading-tight text-balance sm:text-4xl">{title}</h2>
      {lead ? <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">{lead}</p> : null}
    </Reveal>
  );
}

export function ServiceCard({ service, index = 0 }: { service: Service; index?: number }) {
  return (
    <Reveal delay={Math.min(index, 8) * 0.05} className="h-full">
      <Link
        href={`/services/${service.slug}`}
        className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_20px_50px_-20px_var(--glow)] focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="pointer-events-none absolute -top-24 -left-24 size-48 rounded-full bg-fire opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-20" />
        <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-fire group-hover:text-white">
          <ServiceIcon name={service.icon} className="size-6" />
        </span>
        <h3 className="font-display text-lg font-bold">{service.name}</h3>
        {service.tagline ? <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{service.tagline}</p> : <span className="flex-1" />}
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          اكتشف التفاصيل <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" />
        </span>
      </Link>
    </Reveal>
  );
}

export function PlanCard({ plan, cycle, index = 0, showProduct = true }: { plan: Plan; cycle: "monthly" | "yearly"; index?: number; showProduct?: boolean }) {
  const price = cycle === "yearly" ? plan.yearly_price : plan.monthly_price;
  const monthlyEq = cycle === "yearly" && plan.yearly_price ? Number(plan.yearly_price) / 12 : null;
  const saving =
    cycle === "yearly" && plan.yearly_price && plan.monthly_price
      ? Math.round((1 - Number(plan.yearly_price) / (Number(plan.monthly_price) * 12)) * 100)
      : 0;
  return (
    <Reveal delay={index * 0.06} className="h-full">
      <div className={cn(
        "relative flex h-full flex-col rounded-[var(--radius-xl)] border bg-card p-6",
        plan.is_featured ? "border-primary/60 shadow-[0_24px_60px_-24px_var(--glow)]" : "border-border",
      )}>
        {plan.is_featured ? <Badge className="absolute -top-3 right-6 bg-fire text-white">الأكثر طلباً</Badge> : null}
        {showProduct ? <p className="text-xs font-semibold text-primary">{plan.product_name}</p> : null}
        <h3 className="mt-1 font-display text-xl font-bold">{plan.name}</h3>
        {plan.description ? <p className="mt-2 text-sm text-muted-foreground">{plan.description}</p> : null}
        <div className="mt-5 min-h-16">
          {price ? (
            <>
              <p className="font-display text-3xl font-extrabold">
                {formatMoney(price).replace(" د.ع", "")} <span className="text-base font-semibold text-muted-foreground">د.ع / {cycle === "yearly" ? "سنة" : "شهر"}</span>
              </p>
              {monthlyEq ? <p className="mt-1 text-xs text-muted-foreground">≈ {formatMoney(monthlyEq)} شهرياً{saving > 0 ? ` · توفير ${saving}%` : ""}</p> : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{cycle === "yearly" ? "الدفع السنوي غير متاح لهذه الباقة — اطلب عرض سعر." : "السعر حسب الطلب — اطلب عرض سعر."}</p>
          )}
          {Number(plan.setup_fee) > 0 ? <p className="mt-1 text-xs text-muted-foreground">رسوم تأسيس لمرة واحدة: {formatMoney(plan.setup_fee)}</p> : null}
        </div>
        {plan.features.length ? (
          <ul className="mt-5 grid flex-1 gap-2.5 text-sm">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{f}</li>
            ))}
          </ul>
        ) : <span className="flex-1" />}
        <Button asChild variant={plan.is_featured ? "fire" : "outline"} className="mt-6 w-full">
          <Link href={`/request?service=${encodeURIComponent(plan.product_name)}`}>اطلب هذه الباقة</Link>
        </Button>
      </div>
    </Reveal>
  );
}

export function QuoteFallback({ whatsapp }: { whatsapp: string | null }) {
  return (
    <Reveal className="mx-auto max-w-2xl rounded-[var(--radius-2xl)] border border-dashed border-primary/40 bg-card/60 p-8 text-center">
      <h3 className="font-display text-xl font-bold">كل نظام نسعّره حسب حجم مشروعك</h3>
      <p className="mt-3 text-sm text-muted-foreground">
        لم ننشر باقات ثابتة بعد لأن كل مشروع يختلف في عدد الفروع والمستخدمين والوحدات المطلوبة. أرسل لنا تفاصيلك ونرسل لك عرض سعر واضحاً.
      </p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild variant="fire"><Link href="/request">اطلب عرض سعر</Link></Button>
        {whatsapp ? (
          <Button asChild variant="outline"><a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> تواصل عبر واتساب</a></Button>
        ) : null}
      </div>
    </Reveal>
  );
}
