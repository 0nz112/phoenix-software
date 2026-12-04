import { useId } from "react";
import { cn } from "@/lib/utils";
import { PHOENIX_MARK_PATH } from "./phoenix-path";

/** The official PHOENIX mark with its original red→orange gradient. */
export function PhoenixMark({ className, title = "PHOENIX" }: { className?: string; title?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 200" className={cn("size-8", className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#E3161B" />
          <stop offset="1" stopColor="#F77B1E" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} fillRule="evenodd" d={PHOENIX_MARK_PATH} />
    </svg>
  );
}

/** Mark + wordmark, as used in the site header. */
export function PhoenixLogo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-wide", className)} dir="ltr">
      <PhoenixMark className={cn("size-8", markClassName)} />
      <span>PHOENIX</span>
    </span>
  );
}
