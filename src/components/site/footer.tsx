import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PhoenixLogo } from "@/components/brand/logo";
import { InstallButton } from "@/components/pwa/pwa";
import { getPublicSettings, getServices, whatsappLink } from "@/lib/site/data";

export async function SiteFooter() {
  const [settings, services] = await Promise.all([getPublicSettings(), getServices()]);
  const c = settings.contact ?? {};
  const wa = whatsappLink(c.whatsapp);
  const socials = Object.entries(settings.social_links ?? {}).filter(([, v]) => typeof v === "string" && /^https?:\/\//.test(v));
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-border bg-background-2">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[radial-gradient(ellipse_at_50%_130%,var(--glow),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <PhoenixLogo />
          <p className="mt-4 max-w-sm text-sm leading-7 text-muted-foreground">
            نحن لا نبيعك برنامجاً جاهزاً، نحن نبني لك نظاماً يناسب طريقة عملك — أنظمة محاسبية وإدارية، منصات SaaS، مواقع ومنيو إلكتروني لمشاريع العراق.
          </p>
          <ul className="mt-5 flex flex-col gap-2 text-sm">
            {c.phone ? <li className="flex items-center gap-2"><Phone className="size-4 text-primary" /><a href={`tel:${c.phone}`} dir="ltr">{c.phone}</a></li> : null}
            {wa ? <li className="flex items-center gap-2"><MessageCircle className="size-4 text-primary" /><a href={wa} target="_blank" rel="noopener noreferrer">واتساب: <span dir="ltr">{c.whatsapp}</span></a></li> : null}
            {c.email ? <li className="flex items-center gap-2"><Mail className="size-4 text-primary" /><a href={`mailto:${c.email}`}>{c.email}</a></li> : null}
            {c.address ? <li className="flex items-center gap-2"><MapPin className="size-4 text-primary" />{c.address}</li> : null}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-sm font-semibold">حلولنا</h2>
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
            {services.slice(0, 7).map((s) => (
              <li key={s.id}><Link href={`/services/${s.slug}`} className="hover:text-foreground">{s.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-sm font-semibold">روابط</h2>
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <li><Link href="/services" className="hover:text-foreground">جميع الحلول</Link></li>
            <li><Link href="/pricing" className="hover:text-foreground">الباقات والأسعار</Link></li>
            <li><Link href="/request" className="hover:text-foreground">اطلب نظامك الخاص</Link></li>
            <li><Link href="/join" className="hover:text-foreground">انضم إلى فريق المروجين</Link></li>
            <li><Link href="/login" className="hover:text-foreground">تسجيل الدخول</Link></li>
          </ul>
          <InstallButton className="mt-5" />
          {socials.length ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {socials.map(([k, v]) => (
                <a key={k} href={v} target="_blank" rel="noopener noreferrer" className="rounded-full border border-border px-3 py-1 text-xs capitalize hover:border-primary hover:text-primary">{k}</a>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="relative border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {settings.company_name} — جميع الحقوق محفوظة
      </div>
    </footer>
  );
}
