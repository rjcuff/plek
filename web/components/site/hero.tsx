"use client";

import { AtSign, Check, Globe, MailCheck, Map, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { SETUP_LINE } from "@/lib/catalog";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { MapStack } from "./map-stack";

// The hero plays one example job at a time. The search in the headline, the
// agent card and the command under the map all change together.
const JOBS = [
  {
    search: "roofer in Dallas",
    agent: "Claude Code",
    logo: "claude",
    task: "building a lead list",
    steps: ["find roofers in Dallas", "read their websites", "verify the emails", "save leads.csv"],
    command: 'plek leads "roofer" --near "Dallas, TX"',
  },
  {
    search: "coffee shop in Austin",
    agent: "ChatGPT",
    logo: "chatgpt",
    task: "auditing local SEO",
    steps: ["map coffee shops in Austin", "pull ratings and reviews", "rank the weakest five", "draft the audit"],
    command: 'plek search "coffee shop" --near "Austin, TX"',
  },
  {
    search: "gym in Phoenix",
    agent: "Cursor",
    logo: "cursor",
    task: "sizing a market",
    steps: ["count gyms around Phoenix", "compare city by city", "check who has a website", "write the report"],
    command: 'plek search "gym" --near "Phoenix, AZ"',
  },
  {
    search: "cafe in Tampa",
    agent: "Grok",
    logo: "grok",
    task: "scouting a location",
    steps: ["list cafes in Tampa", "group them by zip code", "find zips with none", "rank the gaps"],
    command: 'plek search "cafe" --near "Tampa, FL"',
  },
];
const STEP_MS = 900;
const TICKS_PER_JOB = 4 + 4; // four steps, then a pause to read them

// One soft fade-and-slide for everything that changes between jobs.
const SWAP = { duration: 0.45, ease: EASE_OUT };

type SourceTile = { name: string; note: string; logo?: string; icon?: LucideIcon; soon?: boolean };

// Google Maps and Foursquare show their own logos. The rest have none, so they get a plain icon.
const SOURCES: SourceTile[] = [
  { name: "Google Maps", note: "via DataForSEO", logo: "googlemaps" },
  { name: "Overture", note: "18M+ places", icon: Map },
  { name: "Websites", note: "emails, socials", icon: Globe },
  { name: "MillionVerifier", note: "email checks", icon: MailCheck },
  { name: "Foursquare", note: "coming soon", logo: "foursquare", soon: true },
  { name: "Social profiles", note: "from websites", icon: AtSign },
];

const AGENTS = [
  { name: "Claude", logo: "claude" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Cursor", logo: "cursor" },
  { name: "Grok", logo: "grok" },
];

/** The agents plek works with, as their logos. */
export function AgentLogos() {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      {AGENTS.map(({ name, logo }) => (
        <span key={logo} title={name} className="grid h-7 w-7 place-items-center rounded-md border border-border bg-card sm:h-8 sm:w-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${logo}.svg`} alt={name} className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        </span>
      ))}
    </span>
  );
}

/** Which job is showing and how many of its steps are done. With reduced motion: the first job, finished, standing still. */
function useJob() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => setTick((t) => (t + 1) % (JOBS.length * TICKS_PER_JOB)), STEP_MS);
    return () => clearInterval(timer);
  }, [reduce]);
  if (reduce) return { job: JOBS[0], done: 4 };
  return { job: JOBS[Math.floor(tick / TICKS_PER_JOB)], done: tick % TICKS_PER_JOB };
}

export function Hero() {
  const { job, done } = useJob();

  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-12 pt-10 md:pb-16 md:pt-20">
      <div className="text-center">
        <a
          href="/catalog/"
          className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-1.5 font-mono text-xs hover:border-foreground sm:text-[13px]"
        >
          18M+ US places<span className="hidden sm:inline"> · 4 sources</span> · pay per result ↗
        </a>
        <h1 className="mx-auto mt-6 max-w-4xl md:mt-7 font-mono text-[clamp(32px,5.6vw,68px)] font-normal leading-[1.05] tracking-[-0.04em] text-balance">
          Local business data for AI agents
        </h1>
        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-mono text-[clamp(17px,2.2vw,28px)] text-muted-foreground">
          Ask <AgentLogos /> for every
          <span className="inline-flex items-center text-foreground">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={job.search}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeInOut" }}
                className="whitespace-nowrap"
              >
                {job.search}
              </motion.span>
            </AnimatePresence>
            <span className="caret ml-1 inline-block h-[1em] w-[2px] bg-foreground" />
          </span>
        </p>
      </div>

      <div className="relative mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 md:mt-12 md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6">
        <Wires />

        <div className="order-2 lg:order-1">
          <p className="mb-3 text-sm text-muted-foreground">Your agent</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={job.agent}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={SWAP}
            >
              <div className="flex items-center gap-4 rounded-xl border border-border-strong bg-card p-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/logos/${job.logo}.svg`} alt="" className="h-7 w-7" />
                </span>
                <div>
                  <p className="text-lg font-medium leading-tight">{job.agent}</p>
                  <p className="font-mono text-sm text-muted-foreground">{job.task}</p>
                </div>
              </div>
              <ul className="mt-4 grid gap-0.5 md:mt-5">
                {job.steps.map((step, i) => (
                  <Step key={step} text={step} done={i < done} />
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="order-1 flex flex-col items-center lg:order-2">
          <MapStack className="w-full max-w-[290px] sm:max-w-[360px] lg:max-w-[400px]" />
          <code className="mt-2 max-w-full whitespace-nowrap rounded-lg border border-border-strong bg-card px-3 py-2.5 font-mono text-[11px] sm:px-4 sm:text-[13px] lg:max-w-none">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={job.command}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <span className="text-muted-foreground">$ </span>
                {job.command}
              </motion.span>
            </AnimatePresence>
            <span className={cn("text-success transition-opacity duration-500", done >= 1 ? "opacity-100" : "opacity-0")}> ✓ 200</span>
          </code>
        </div>

        <div className="order-3">
          <p className="mb-3 text-sm text-muted-foreground">Where the data comes from</p>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {SOURCES.map((source) => (
              <div
                key={source.name}
                className={cn(
                  "flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-3 sm:grid sm:justify-items-center sm:gap-2 sm:py-5 sm:text-center",
                  source.soon && "border-dashed opacity-60",
                )}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center sm:h-9 sm:w-9">
                  {source.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/logos/${source.logo}.svg`} alt="" className="h-7 w-7" />
                  ) : source.icon ? (
                    <source.icon className="h-6 w-6" strokeWidth={1.6} />
                  ) : null}
                </span>
                <span className="min-w-0 sm:contents">
                  <span className="block truncate text-sm font-medium leading-tight sm:text-base">{source.name}</span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground sm:-mt-1 sm:text-xs">{source.note}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center font-mono text-xs text-muted-foreground">one key · no scrapers to run · no subscription</p>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-3xl md:mt-14 rounded-2xl border border-border-strong bg-card p-3 pt-4">
        <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 pb-3">
          <span className="font-medium">Set up in one line</span>
          <span className="text-sm text-muted-foreground">Paste it into your agent. It does the rest.</span>
        </p>
        <div className="flex items-center gap-3 rounded-xl bg-foreground py-2 pl-4 pr-2 text-background sm:pl-5">
          <code className="scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[13px] sm:text-[15px]">
            <span className="text-white/50">$ </span>
            {SETUP_LINE}
          </code>
          <CopyButton value={SETUP_LINE} label="Copy" className="bg-background px-5 text-foreground hover:bg-background/90" />
        </div>
      </div>
    </section>
  );
}

/** One step in the agent's list. The dot fills and the check grows in when it's done. */
function Step({ text, done }: { text: string; done: boolean }) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 px-1 py-2 font-mono text-sm transition-opacity duration-500 ease-out md:text-[15px]",
        done ? "opacity-100" : "opacity-35",
      )}
    >
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-border bg-card">
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full transition-[background-color,transform] duration-500 ease-out",
            done ? "scale-125 bg-accent" : "scale-100 bg-border-strong",
          )}
        />
      </span>
      <span className="flex-1">{text}</span>
      <Check
        className={cn(
          "h-4 w-4 text-success transition-[opacity,transform] duration-500 ease-out",
          done ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      />
    </li>
  );
}

/** Thin lines from the agent card into the map, and from the map out to each source. Wide screens only. */
function Wires() {
  const sourceRows = [70, 150, 230, 310, 390];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 460"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
    >
      <path className="wire" d="M 370 95 C 440 95, 450 230, 520 230" />
      {sourceRows.map((y) => (
        <path key={y} className="wire" d={`M 690 230 C 760 230, 760 ${y}, 840 ${y}`} />
      ))}
    </svg>
  );
}
