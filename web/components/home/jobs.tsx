"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useGetKey } from "@/components/site/get-key";

// One example per hero role. Rows are made up (and say so); the fields and prices are the real ones.
type Row = [business: string, signal: string, contact: string, cost: string];
type Job = { role: string; ask: string; command: string; connectors: string; rows: Row[] };

const JOBS: Job[] = [
  {
    role: "Local sales team",
    ask: "Roofers in Dallas with an email",
    command: 'plek leads "roofer" --near "Dallas, TX"',
    connectors: "Google Maps · websites · mail-server check",
    rows: [
      ["Trinity Ridge Roofing", "4.9 ★ · 312 reviews", "office@trin•••.com", "$0.005"],
      ["Lone Star Roof Co", "4.7 ★ · 208 reviews", "hello@lone•••.com", "$0.005"],
      ["Oak Cliff Roofing", "4.8 ★ · 96 reviews", "jim@oakc•••.com", "$0.005"],
      ["Big D Exteriors", "4.5 ★ · 141 reviews", "no email found", "$0.002"],
      ["Prestonwood Roofers", "4.6 ★ · 77 reviews", "info@pres•••.com", "$0.005"],
    ],
  },
  {
    role: "Web design prospector",
    ask: "Plumbers in Phoenix with tired websites",
    command: 'plek leads "plumber" --near "Phoenix, AZ"',
    connectors: "Google Maps · websites · website health · domain age",
    rows: [
      ["Desert Flow Plumbing", "not mobile-ready · © 2016", "service@des•••.com", "$0.005"],
      ["Camelback Plumbing", "no https · © 2018", "office@cam•••.com", "$0.005"],
      ["Valley Pipe Pros", "no contact form · © 2019", "team@val•••.com", "$0.005"],
      ["Sonoran Rooter", "no click-to-call · © 2020", "info@son•••.com", "$0.005"],
      ["Arcadia Drain Co", "domain from 2009 · © 2015", "no email found", "$0.002"],
    ],
  },
  {
    role: "New-business scout",
    ask: "Restaurants that opened in SF this month",
    command: 'plek new "restaurant" --in "San Francisco"',
    connectors: "city open data · owner names",
    rows: [
      ["Little Fig Kitchen", "opened Dec 2 · owner listed", "1420 Valencia St", "$0.0005"],
      ["Sunset Noodle Bar", "opened Nov 29 · owner listed", "2215 Irving St", "$0.0005"],
      ["Corazón Taquería", "opened Nov 26", "3088 24th St", "$0.0005"],
      ["North Beach Slice", "opened Nov 21 · owner listed", "550 Columbus Ave", "$0.0005"],
      ["Dogpatch Coffee Lab", "opened Nov 18", "901 Minnesota St", "$0.0005"],
    ],
  },
  {
    role: "Contractor scout",
    ask: "Dallas electricians and their Texas licenses",
    command: 'plek leads "electrician" --near "Dallas, TX"',
    connectors: "Google Maps · websites · Texas TDLR",
    rows: [
      ["Bright Line Electric", "license active · expires 2027-08", "office@bri•••.com", "$0.005"],
      ["Mesquite Power Co", "license expires in 41 days", "info@mes•••.com", "$0.005"],
      ["Ross Ave Electrical", "license active · holder named", "dan@ros•••.com", "$0.005"],
      ["Garland Wiring", "license expired 2026-10", "no email found", "$0.002"],
      ["Uptown Sparks", "license active · expires 2028-01", "hi@upt•••.com", "$0.005"],
    ],
  },
  {
    role: "Market researcher",
    ask: "Gyms in every Phoenix-area city",
    command: 'plek search "gym" --near "Phoenix, AZ" --source open',
    connectors: "Overture open data",
    rows: [
      ["Phoenix", "212 gyms · 81% with a website", "—", "$0.106"],
      ["Mesa", "96 gyms · 77% with a website", "—", "$0.048"],
      ["Scottsdale", "88 gyms · 90% with a website", "—", "$0.044"],
      ["Chandler", "61 gyms · 84% with a website", "—", "$0.031"],
      ["Gilbert", "47 gyms · 79% with a website", "—", "$0.024"],
    ],
  },
];

/** treg-style picker: jobs on the left, a sample result table on the right. */
export function Jobs() {
  const [index, setIndex] = useState(0);
  const job = JOBS[index];
  const openSetup = useGetKey();
  return (
    <div className="mt-14 grid overflow-hidden rounded-2xl border border-border bg-card shadow-[0_30px_60px_-30px_rgb(16_17_15/0.18)] lg:grid-cols-[272px_1fr]">
      <div className="border-b border-border bg-background p-3 lg:border-b-0 lg:border-r">
        <p className="px-3 pb-3 pt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-foreground/45">Job</p>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
          {JOBS.map((j, i) => (
            <li key={j.role}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                className={cn(
                  "w-full min-w-0 rounded-xl px-3.5 py-3 text-left transition-colors",
                  i === index ? "border border-border bg-card shadow-[inset_3px_0_0_var(--accent)]" : "border border-transparent hover:bg-card/60",
                )}
              >
                <span className={cn("block text-[14.5px] font-medium", i !== index && "text-foreground/65")}>{j.role}</span>
                <span className="mt-0.5 block truncate font-mono text-[11.5px] text-foreground/45">{j.connectors}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">
        <div className="px-6 pb-5 pt-7 md:px-8">
          <h3 className="text-[24px] font-normal tracking-[-0.02em]">{job.ask}</h3>
          <p className="mt-2 font-mono text-[11.5px] uppercase tracking-[0.1em] text-foreground/45">Sample rows · made-up businesses</p>
          <code className="mt-5 inline-block rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-[12.5px]">
            <span className="text-foreground/45">$ </span>
            {job.command}
          </code>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-y border-border font-mono text-[11px] uppercase tracking-[0.1em] text-foreground/45">
                <th className="w-14 py-3 pl-6 text-left font-normal md:pl-8">#</th>
                <th className="py-3 text-left font-normal">Business</th>
                <th className="py-3 text-left font-normal">Signal</th>
                <th className="py-3 text-left font-normal">Contact</th>
                <th className="py-3 pr-6 text-right font-normal md:pr-8">Cost</th>
              </tr>
            </thead>
            <tbody key={job.role} className="swap-in">
              {job.rows.map(([business, signal, contact, cost], i) => (
                <tr key={business} className={cn("border-b border-border last:border-b-0", i === 0 && "bg-accent/[0.05]")}>
                  <td className="py-3.5 pl-6 font-mono text-[12px] text-foreground/45 md:pl-8">{String(i + 1).padStart(2, "0")}</td>
                  <td className={cn("py-3.5 font-medium", i === 0 && "text-accent")}>{business}</td>
                  <td className="py-3.5 text-foreground/70">{signal}</td>
                  <td className="py-3.5 font-mono text-[12.5px] text-foreground/60">{contact}</td>
                  <td className="py-3.5 pr-6 text-right font-mono text-[12.5px] md:pr-8">{cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4 md:px-8">
          <span className="font-mono text-[11.5px] text-foreground/45">You pay per row returned · emails only when found</span>
          <button type="button" onClick={openSetup} className="rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium hover:border-border-strong">
            Try it with $1 free
          </button>
        </div>
      </div>
    </div>
  );
}
