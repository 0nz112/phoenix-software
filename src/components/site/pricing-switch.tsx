"use client";

import { useState } from "react";
import { motion } from "motion/react";
import type { Plan } from "@/lib/site/data";
import { cn } from "@/lib/utils";
import { PlanCard } from "./sections";

export function PricingSwitch({ plans, showProduct = true }: { plans: Plan[]; showProduct?: boolean }) {
  const hasYearly = plans.some((p) => p.yearly_price);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  return (
    <div>
      {hasYearly ? (
        <div role="radiogroup" aria-label="دورة الدفع" className="relative mx-auto mb-10 grid w-fit grid-cols-2 rounded-full border border-border bg-card p-1 text-sm">
          {(["monthly", "yearly"] as const).map((c) => (
            <button key={c} role="radio" aria-checked={cycle === c} onClick={() => setCycle(c)}
              className={cn("relative z-10 rounded-full px-5 py-2 font-semibold transition-colors", cycle === c ? "text-white" : "text-muted-foreground hover:text-foreground")}>
              {cycle === c ? <motion.span layoutId="cycle-pill" className="absolute inset-0 -z-10 rounded-full bg-fire" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} /> : null}
              {c === "monthly" ? "شهري" : "سنوي"}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((p, i) => <PlanCard key={p.id} plan={p} cycle={cycle} index={i} showProduct={showProduct} />)}
      </div>
    </div>
  );
}
