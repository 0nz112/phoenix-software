import { Reveal, RevealText } from "./motion";

export function PageHero({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden pt-32 pb-14 sm:pt-40 sm:pb-20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,var(--glow),transparent_60%)]" />
      <div className="surface-grid pointer-events-none absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto max-w-4xl px-5 text-center">
        {eyebrow ? <Reveal><span className="inline-block rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{eyebrow}</span></Reveal> : null}
        <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight text-balance sm:text-5xl"><RevealText text={title} /></h1>
        {lead ? <Reveal delay={0.2}><p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{lead}</p></Reveal> : null}
        {children}
      </div>
    </section>
  );
}
