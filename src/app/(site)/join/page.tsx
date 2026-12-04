import type { Metadata } from "next";
import { Briefcase, GraduationCap, MapPin, TrendingUp, Wallet, Users } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { JoinForm } from "@/components/site/join-form";
import { Reveal } from "@/components/site/motion";
import { SectionHeading } from "@/components/site/sections";

export const metadata: Metadata = { title: "انضم إلى فريق Phoenix", description: "انضم إلى فريق المندوبين الميدانيين في Phoenix واحصل على عمولات على الاشتراكات والتجديدات." };

const PERKS = [
  { icon: Wallet, t: "عمولة على كل اشتراك", d: "تحصل على عمولة عن كل عميل جديد يشترك عن طريقك." },
  { icon: TrendingUp, t: "دخل متجدد", d: "عمولات على تجديدات العملاء الذين جلبتهم حسب عقدك." },
  { icon: MapPin, t: "منطقتك أولاً", d: "اعمل في محافظتك ومنطقتك مع أصحاب مشاريع تعرفهم." },
  { icon: GraduationCap, t: "تدريب كامل", d: "نعرّفك على الأنظمة وطريقة عرضها قبل أن تبدأ." },
  { icon: Briefcase, t: "بوابة خاصة بك", d: "تابع مشاريعك وعمولاتك ومستحقاتك من لوحة خاصة بك." },
  { icon: Users, t: "فريق يدعمك", d: "مدير مبيعات يتابع معك ويساعدك على إغلاق الصفقات." },
];

export default function JoinPage() {
  return (
    <>
      <PageHero eyebrow="انضم إلى الفريق" title="حوّل مهاراتك في التواصل إلى مصدر دخل متجدد" lead="نبحث عن مندوبين ميدانيين في كل المحافظات يعرّفون أصحاب المشاريع بحلول Phoenix الرقمية." />
      <section className="pb-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PERKS.map(({ icon: Icon, t, d }, i) => (
              <Reveal key={t} delay={i * 0.05} className="rounded-[var(--radius-lg)] border border-border bg-card p-6">
                <span className="mb-4 grid size-11 place-items-center rounded-xl bg-fire text-white"><Icon className="size-5" /></span>
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
              </Reveal>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">نسب العمولات وشروطها تُحدد في عقد كل مندوب وتُعرض عليك قبل التوقيع.</p>
        </div>
      </section>
      <section id="apply" className="scroll-mt-24 pb-24">
        <div className="mx-auto max-w-3xl px-5">
          <SectionHeading eyebrow="قدّم الآن" title="طلب الانضمام" lead="املأ بياناتك وسيتواصل معك فريقنا لتحديد موعد المقابلة." />
          <Reveal className="rounded-[var(--radius-2xl)] border border-border bg-card p-6 sm:p-8"><JoinForm /></Reveal>
        </div>
      </section>
    </>
  );
}
