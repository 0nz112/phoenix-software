import { AlertCircle, CheckCircle2 } from "lucide-react";

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null;
  const isError = Boolean(error);
  return (
    <div
      role={isError ? "alert" : "status"}
      className={
        "flex items-start gap-2 rounded-[var(--radius-md)] border px-3.5 py-3 text-sm " +
        (isError ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-success/30 bg-success/10 text-success")
      }
    >
      {isError ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
      <span>{error ?? success}</span>
    </div>
  );
}
