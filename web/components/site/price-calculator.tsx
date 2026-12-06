"use client";

import Link from "next/link";
import { useState } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RangeSlider } from "@/components/motion/range-slider";
import { Switch } from "@/components/motion/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { PRICE, money } from "@/lib/catalog";

// Worst case: every place comes back with an email. Usually it's less,
// because the email premium is only charged when an email is found.

// Outscraper's all-in price with emails, about $10 per 1,000: the middle of the $9 to $11 on /compare.
const OUTSCRAPER_PER_LEAD = 10_000;

export function PriceCalculator() {
  const [count, setCount] = useState(1000);
  const [source, setSource] = useState<"google" | "open">("google");
  const [verify, setVerify] = useState(false);

  const perLead = PRICE[source] + PRICE.email + (verify ? PRICE.verify : 0);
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs value={source} onValueChange={(v) => setSource(v as "google" | "open")} variant="segment">
            <TabsList>
              <TabsTrigger value="google">Google Maps</TabsTrigger>
              <TabsTrigger value="open">Open data</TabsTrigger>
            </TabsList>
          </Tabs>
          <label className="flex items-center gap-2.5 text-sm">
            <Switch checked={verify} onCheckedChange={setVerify} size="sm" />
            Verify emails
          </label>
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
