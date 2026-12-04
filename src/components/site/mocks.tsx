"use client";

import { motion } from "motion/react";
import { PhoenixMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/*
 * Product illustrations drawn in code (theme-aware, crisp at any size).
 * Figures inside them are illustrative and labelled as such for screen readers.
 */

const bars = [38, 52, 44, 68, 58, 76, 64, 88, 72, 94, 82, 100];

export function DashboardMock({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="مثال توضيحي للوحة تحكم نظام Phoenix"
      className={cn("relative overflow-hidden rounded-[22px] border border-border bg-card shadow-lg", className)}
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ms-3 h-5 flex-1 rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-[64px_1fr] sm:grid-cols-[120px_1fr]">
        <div className="hidden flex-col gap-2 border-e border-border p-3 sm:flex">
          <PhoenixMark className="mb-2 size-7" />
          {[70, 55, 80, 60, 45].map((w, i) => (
            <span key={i} className={cn("h-2.5 rounded-full", i === 0 ? "bg-primary/70" : "bg-muted")} style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="col-span-2 flex flex-col gap-3 p-3 sm:col-span-1 sm:p-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["المبيعات", "bg-fire"],
              ["الطلبات", "bg-accent"],
              ["الأرباح", "bg-success"],
            ].map(([label, color], i) => (
              <motion.div
                key={label}
                className="rounded-xl border border-border bg-background/60 p-2.5"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.12 }}
              >
                <p className="text-[10px] text-muted-foreground">{label}</p>
                <div className="mt-1.5 h-3 w-3/4 rounded bg-foreground/80" />
                <div className={cn("mt-2 h-1 rounded-full", color)} />
              </motion.div>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-background/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="h-2.5 w-20 rounded-full bg-muted" />
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[9px] text-primary">شهري</span>
            </div>
            <div className="flex h-24 items-end gap-1.5 sm:h-28" dir="ltr">
              {bars.map((h, i) => (
                <motion.span
                  key={i}
                  className="flex-1 rounded-t-[4px] bg-gradient-to-t from-[#b3261e] via-[#ff5a1f] to-[#ffa22e]"
                  initial={{ height: 0 }}
                  animate={{ height: `${h}%` }}
                  transition={{ duration: 0.9, delay: 0.7 + i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                />
              ))}
            </div>
          </div>
          <div className="grid gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="flex items-center gap-2 rounded-lg bg-background/60 px-2.5 py-2"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.2 + i * 0.15 }}
              >
                <span className="size-5 rounded-md bg-muted" />
                <span className="h-2 flex-1 rounded-full bg-muted" />
                <span className={cn("h-4 w-12 rounded-full", i === 1 ? "bg-warning/25" : "bg-success/25")} />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PhoneMenuMock({ className }: { className?: string }) {
  const items = ["برغر كلاسيك", "شاورما عربي", "عصير برتقال", "كيك شوكولا"];
  return (
    <div role="img" aria-label="مثال توضيحي لمنيو إلكتروني على الهاتف"
      className={cn("relative w-44 rounded-[30px] border-[6px] border-[#2a1d17] bg-card p-2 shadow-lg sm:w-52", className)}>
      <div className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-[#2a1d17]" />
      <div className="rounded-2xl bg-fire p-3 text-white">
        <p className="text-[10px] opacity-80">المنيو</p>
        <p className="font-display text-sm font-bold">مطعمك هنا</p>
      </div>
      <div className="mt-2 flex gap-1.5">
        {["الكل", "وجبات", "مشروبات"].map((c, i) => (
          <span key={c} className={cn("rounded-full px-2 py-0.5 text-[9px]", i === 0 ? "bg-primary text-white" : "bg-muted text-muted-foreground")}>{c}</span>
        ))}
      </div>
      <ul className="mt-2 grid gap-1.5">
        {items.map((name, i) => (
          <motion.li key={name} className="flex items-center gap-2 rounded-xl bg-background/70 p-1.5"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 + i * 0.12 }}>
            <span className="size-8 rounded-lg bg-gradient-to-br from-[#ffa22e] to-[#e0480f] opacity-80" />
            <span className="flex-1 text-[10px] font-medium">{name}</span>
            <span className="h-3 w-8 rounded bg-muted" />
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

export function PosMock({ className }: { className?: string }) {
  return (
    <div role="img" aria-label="مثال توضيحي لشاشة نقطة بيع"
      className={cn("grid grid-cols-[1.4fr_1fr] gap-3 rounded-[22px] border border-border bg-card p-3 shadow-lg", className)}>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => (
          <motion.div key={i} className="aspect-square rounded-xl border border-border bg-background/60 p-1.5"
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 + i * 0.05 }}>
            <div className="h-3/5 rounded-lg bg-gradient-to-br from-[#ffd27a]/60 to-[#ff5a1f]/50" />
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-muted" />
          </motion.div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-background/60 p-2">
        {[0, 1, 2, 3].map((i) => <div key={i} className="flex justify-between"><span className="h-2 w-14 rounded-full bg-muted" /><span className="h-2 w-6 rounded-full bg-muted" /></div>)}
        <div className="mt-auto rounded-lg bg-fire py-2 text-center text-[10px] font-bold text-white">دفع</div>
      </div>
    </div>
  );
}

export function MockFor({ category, className }: { category: string; className?: string }) {
  if (category === "menu") return <div className={cn("flex justify-center", className)}><PhoneMenuMock /></div>;
  if (category === "pos" || category === "restaurant") return <PosMock className={className} />;
  return <DashboardMock className={className} />;
}

/** Small floating notification chip used around the hero visual. */
export function Toast({ title, body, tone = "fire", className }: { title: string; body: string; tone?: "fire" | "success"; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5 rounded-2xl border border-border bg-popover/95 px-3 py-2.5 shadow-lg backdrop-blur", className)}>
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl text-white", tone === "fire" ? "bg-fire" : "bg-success")}>
        <PhoenixMark className="size-4 brightness-0 invert" />
      </span>
      <span className="leading-tight">
        <span className="block text-xs font-semibold">{title}</span>
        <span className="block text-[11px] text-muted-foreground">{body}</span>
      </span>
    </div>
  );
}
