"use client";

import { Globe, Phone, Share2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Window } from "@/components/site/blocks";
import { localPages, title } from "@/lib/local-pages";
import { cn } from "@/lib/utils";

// Pick a trade and a city and see real businesses from the open data. All static, no API call.
const KINDS = [...new Map(localPages.map((p) => [p.query, p.plural])).entries()];
const CITIES = [...new Set(localPages.map((p) => `${p.city}, ${p.state}`))];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
        on ? "pick-pop border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function LeadPicker() {
  const reduce = useReducedMotion();
  const [query, setQuery] = useState("roofer");
  const [place, setPlace] = useState("Dallas, TX");
  const page = localPages.find((p) => p.query === query && `${p.city}, ${p.state}` === place) ?? localPages[0];
  const prompt = `Find every ${page.query} in ${place} with an email and save them to ${page.slug}.csv.`;

  return (
    <div className="grid gap-3">
      <div className="scrollbar-hide flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
        {KINDS.map(([q, plural]) => (
          <Chip key={q} on={q === query} onClick={() => setQuery(q)}>{title(plural)}</Chip>
        ))}
      </div>
      <div className="scrollbar-hide flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
        {CITIES.map((c) => (
          <Chip key={c} on={c === place} onClick={() => setPlace(c)}>{c}</Chip>
        ))}
      </div>

      <Window
        title={
          <span>
            <NumberTicker value={page.total} className="text-foreground" /> {page.plural} near {place}
          </span>
        }
      >
        <ul className="divide-y divide-border">
          <AnimatePresence mode="popLayout" initial={false}>
            {page.samples.map((s, i) => (
              <motion.li
                key={`${page.slug}-${s.name}`}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.25, delay: reduce ? 0 : i * 0.05 }}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{s.name}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">{s.domain}</span>
                </span>
                <span className="flex shrink-0 gap-1.5 text-muted-foreground" aria-label="What plek has for it">
                  <Globe className="h-3.5 w-3.5" aria-label="website" />
                  {s.phone && <Phone className="h-3.5 w-3.5" aria-label="phone" />}
                  {s.socials && <Share2 className="h-3.5 w-3.5" aria-label="social profiles" />}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <div className="flex items-center gap-2 border-t border-border bg-muted/40 py-2 pl-4 pr-2">
          <code className="scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs">{prompt}</code>
          <CopyButton value={prompt} label="Copy" />
        </div>
      </Window>
      <p className="font-mono text-[11px] text-muted-foreground">
        real businesses from open map data ·{" "}
        <a href={`/leads/${page.slug}/`} className="underline underline-offset-2 hover:text-foreground">see the {page.city} page</a>
      </p>
    </div>
  );
}
