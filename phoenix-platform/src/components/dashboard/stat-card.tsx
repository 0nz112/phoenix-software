import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "fire" | "success" | "warning" | "danger";
  className?: string;
}) {
  // "12,500 د.ع" → amount + smaller currency unit, so long figures fit on phones.
  const m = /^(-?[\d,.]+)\s(.+)$/.exec(value);
  const [amount, unit] = m ? [m[1], m[2]] : [value, null];
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md",
        className,
      )}
    >
      {tone === "fire" ? <div className="absolute inset-x-0 top-0 h-1 bg-fire" /> : null}
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-2 whitespace-nowrap font-display text-xl font-bold tabular sm:text-[26px]",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-destructive",
        )}
      >
        {unit ? (
          <>
            <bdi>{amount}</bdi> <span className="text-xs font-medium text-muted-foreground sm:text-sm">{unit}</span>
          </>
        ) : (
          <bdi>{value}</bdi>
        )}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}
