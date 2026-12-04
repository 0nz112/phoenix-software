"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintButton({ auto = false, label = "طباعة / حفظ PDF" }: { auto?: boolean; label?: string }) {
  useEffect(() => {
    if (auto) { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }
  }, [auto]);
  return (
    <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-[#e0480f] px-4 py-2 text-sm font-semibold text-white print:hidden">
      <Printer className="size-4" /> {label}
    </button>
  );
}
