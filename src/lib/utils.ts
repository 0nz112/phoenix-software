import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const numberFmt = new Intl.NumberFormat("en-US");

/** Money is stored as NUMERIC in IQD by default; always format on the server-provided string. */
export function formatMoney(value: number | string | null | undefined, currency = "IQD") {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  const label = currency === "IQD" ? "د.ع" : currency;
  return `${numberFmt.format(Math.round(n))} ${label}`;
}

export function formatNumber(value: number | string | null | undefined) {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return numberFmt.format(n);
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }).format(d);
}
