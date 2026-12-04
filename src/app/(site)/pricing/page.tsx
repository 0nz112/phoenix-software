import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { PricingSwitch } from "@/components/site/pricing-switch";
import { QuoteFallback } from "@/components/site/sections";
import { getPlans, getPublicSettings, whatsappLink } from "@/lib/site/data";

export const metadata: Metadata = { title: "الباقات والأسعار", description: "باقات اشتراك شهرية وسنوية لأنظمة Phoenix." };

export default async function PricingPage() {
  const [plans, settings] = await Promise.all([getPlans(), getPublicSettings()]);
  const wa = whatsappLink(settings.contact?.whatsapp, "مرحباً، أريد عرض سعر لنظام من Phoenix");
  const byProduct = Map.groupBy(plans, (p) => p.product_name);
  return (
    <>
      <PageHero eyebrow="الباقات" title="أسعار واضحة بلا مفاجآت" lead="اختر الدفع الشهري أو السنوي. كل الأسعار بالدينار العراقي ويمكن ترقية باقتك في أي وقت." />
      <div className="mx-auto max-w-7xl px-5 pb-24">
        {plans.length ? (
          [...byProduct.entries()].map(([name, list]) => (
            <section key={name} className="mb-16">
              <h2 className="mb-8 text-center font-display text-2xl font-bold">{name}</h2>
              <PricingSwitch plans={list} showProduct={false} />
            </section>
          ))
        ) : (
          <QuoteFallback whatsapp={wa} />
        )}
      </div>
    </>
  );
}
