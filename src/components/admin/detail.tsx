import { cn } from "@/lib/utils";

export function DetailList({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2", className)}>
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 border-b border-border/60 pb-2 sm:block sm:border-0 sm:pb-0">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="font-medium sm:mt-0.5">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ title, actions, children, className }: { title: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[var(--radius-xl)] border border-border bg-card p-5", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold">{title}</h2>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
