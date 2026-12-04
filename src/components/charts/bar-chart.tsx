"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/utils";

type Point = { label: string; value: number };

/**
 * Single-series bar chart (one hue = brand primary, no legend — the title names the series).
 * Thin bars with 4px rounded data-ends, recessive grid, hover tooltip, and an accessible table fallback.
 */
export function BarChart({ data, title, format = (n) => formatMoney(n), height = 220 }: { data: Point[]; title: string; format?: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = niceCeil(max);
  const W = 640, H = height, padB = 26, padT = 12, padX = 8;
  const plotH = H - padB - padT;
  const step = (W - padX * 2) / Math.max(1, data.length);
  const barW = Math.min(36, step * 0.55);
  const ticks = [0, 0.5, 1].map((t) => t * nice);
  return (
    <figure className="relative">
      <figcaption className="sr-only">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = padT + plotH - (t / nice) * plotH;
          return (
            <g key={t}>
              <line x1={padX} x2={W - padX} y1={y} y2={y} stroke="var(--border)" strokeWidth={1} strokeDasharray={t === 0 ? undefined : "3 4"} />
              {t > 0 ? <text x={padX} y={y - 4} fontSize={10} fill="var(--muted-foreground)" direction="ltr">{compact(t)}</text> : null}
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / nice) * plotH;
          const cx = padX + step * i + step / 2;
          const x = cx - barW / 2, y = padT + plotH - h;
          const r = Math.min(4, h);
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`}>
              <rect x={cx - step / 2} y={padT} width={step} height={plotH} fill="transparent" />
              {h > 0 ? (
                <path d={`M${x},${padT + plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${padT + plotH} Z`}
                  fill="var(--primary)" opacity={hover === null || hover === i ? 1 : 0.45} />
              ) : null}
              {data.length <= 8 || (data.length - 1 - i) % 2 === 0 ? (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">{d.label}</text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {hover !== null ? (
        <div className="pointer-events-none absolute top-0 rounded-lg border border-border bg-popover px-3 py-1.5 text-xs shadow-lg"
          style={{ left: `${((padX + step * hover + step / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
          <p className="text-muted-foreground">{data[hover].label}</p>
          <p className="font-semibold tabular">{format(data[hover].value)}</p>
        </div>
      ) : null}
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer">عرض كجدول</summary>
        <table className="mt-2 w-full"><tbody>{data.map((d) => <tr key={d.label}><td className="py-0.5">{d.label}</td><td className="text-end tabular">{format(d.value)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

function niceCeil(n: number) {
  const p = 10 ** Math.floor(Math.log10(n));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= n) return m * p;
  return 10 * p;
}

function compact(n: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
