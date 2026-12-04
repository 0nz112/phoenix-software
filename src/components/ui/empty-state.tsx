import { cn } from "@/lib/utils";
import { PhoenixMark } from "@/components/brand/logo";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] border border-dashed border-border px-6 py-14 text-center", className)}>
      <PhoenixMark className="size-12 opacity-30" />
      <h3 className="font-display text-base font-semibold">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}
