"use client";

import Link from "next/link";
import { useState } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RangeSlider } from "@/components/motion/range-slider";
import { PRICE, money } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const SOURCES = [
  ["google", "Google Maps"],
  ["open", "Open data"],
] as const;

// Worst case: every place comes back with an email. Usually it's less,
// because the email premium is only charged when an email is found.

// Outscraper's all-in price with emails, about $10 per 1,000: the middle of the $9 to $11 on /compare.
const OUTSCRAPER_PER_LEAD = 10_000;

export function PriceCalculator() {
  const [count, setCount] = useState(1000);
  const [source, setSource] = useState<"google" | "open">("google");

  const perLead = PRICE[source] + PRICE.email;
  const total = count * perLead;

  return (
    <div className="grid overflow-hidden rounded-xl bg-card border border-border-strong md:grid-cols-[1.3fr_1fr]">
      <div className="grid gap-6 p-6">
        <label className="grid gap-3 text-sm">
          <span className="flex justify-between">
            <span className="font-medium">Leads</span>
            <span className="font-mono tabular-nums">{count.toLocaleString("en-US")}</span>
          </span>
          <RangeSlider value={count} onValueChange={setCount} min={100} max={20000} step={100} aria-label="Number of leads" />
        </label>
        <div role="radiogroup" aria-label="Source" className="inline-flex w-fit rounded-full bg-muted p-1 text-sm">
          {SOURCES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={source === value}
              onClick={() => setSource(value)}
              className={cn(
                "whitespace-nowrap rounded-full px-4 py-1.5 transition-colors duration-150",
                source === value ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid content-center gap-1 border-t border-border bg-muted/60 p-6 md:border-l md:border-t-0">
        <span className="text-sm text-muted-foreground">At most</span>
        <NumberTicker value={total} format={(v) => money(v)} className="font-mono text-4xl font-medium tracking-tight" />
        <span className="text-sm text-muted-foreground">
          <Link href="/compare/" className="link">
            Outscraper with emails
          </Link>
          : about {money(count * OUTSCRAPER_PER_LEAD)}
        </span>
      </div>
    </div>
  );
}
