"use client";

import { AtSign, Check, Globe, MailCheck, Map, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { SETUP_LINE } from "@/lib/catalog";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { Aura } from "./aura";
import { PlekBlock } from "./plek-block";

// The hero plays one example job at a time. The agent card and the command change together.
const JOBS: { agent: string; logo: string; task: string; steps: string[]; command: string }[] = [
  {
    agent: "Claude Code",
    logo: "claude",
    task: "building a lead list",
    steps: ["find roofers in Dallas", "read their websites", "check the emails", "save leads.csv"],
    command: 'plek leads "roofer" --near "Dallas, TX"',
  },
  {
    agent: "ChatGPT",
    logo: "chatgpt",
    task: "auditing local SEO",
    steps: ["map coffee shops in Austin", "pull ratings and reviews", "rank the weakest five", "draft the audit"],
    command: 'plek search "coffee shop" --near "Austin, TX"',
  },
  {
    agent: "Cursor",
    logo: "cursor",
    task: "sizing a market",
    steps: ["count gyms around Phoenix", "compare city by city", "check who has a website", "write the report"],
    command: 'plek search "gym" --near "Phoenix, AZ"',
  },
  {
    agent: "Grok",
    logo: "grok",
    task: "scouting a location",
    steps: ["list cafes in Tampa", "group them by zip code", "find zips with none", "rank the gaps"],
    command: 'plek search "cafe" --near "Tampa, FL"',
  },
  {
    agent: "OpenClaw",
    logo: "openclaw",
    task: "prospecting from chat",
    steps: ["find med spas in Miami", "read their websites", "check who books online", "send the shortlist"],
    command: 'plek leads "med spa" --near "Miami, FL"',
  },
];
const STEP_MS = 900;
const TICKS_PER_JOB = 4 + 4; // four steps, then a pause to read them

// One soft fade-and-slide for everything that changes between jobs.
const SWAP = { duration: 0.45, ease: EASE_OUT };

type SourceTile = { name: string; logo?: string; icon?: LucideIcon; soon?: boolean };

// Google Maps and Foursquare show their own logos. The rest have none, so they get a plain icon.
const SOURCES: SourceTile[] = [
  { name: "Google Maps", logo: "googlemaps" },
  { name: "Overture", icon: Map },
  { name: "Websites", icon: Globe },
  { name: "Email checks", icon: MailCheck },
  { name: "Foursquare", logo: "foursquare", soon: true },
  { name: "Social profiles", icon: AtSign },
];

const AGENTS = [
  { name: "Claude", logo: "claude" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Cursor", logo: "cursor" },
  { name: "Grok", logo: "grok" },
  { name: "OpenClaw", logo: "openclaw" },
];
// Logos in color look right on dark too; the black ones have a white file for dark.
const COLOR_LOGOS = new Set(["claude", "openclaw"]);

/** The agents plek works with, as their logos. On dark, the black logos switch to their white files. */
export function AgentLogos({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      {AGENTS.map(({ name, logo }) => (
        <span
          key={logo}
          title={name}
          className={cn(
            "grid h-7 w-7 place-items-center rounded-md border sm:h-8 sm:w-8",
            dark ? "border-white/15 bg-white/5" : "border-border bg-card",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${dark && !COLOR_LOGOS.has(logo) ? `${logo}-white` : logo}.svg`} alt={name} className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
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
  const { gridRef, agentRef, mapRef, toolsRef, paths } = useWires();

  return (
    <section className="relative isolate mx-auto flex max-w-[1320px] flex-col px-5 pb-10 pt-10 md:px-10 md:pt-14">
      <Aura />
      <div className="order-1 text-center">
        <a
          href="/catalog/"
          className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-1.5 font-mono text-xs tracking-wide hover:border-foreground sm:px-5 sm:py-2 sm:text-[13px]"
        >
          18M+ US places · pay per result ↗
        </a>
        <h1 className="mx-auto mt-5 max-w-4xl font-mono text-[clamp(30px,4.6vw,60px)] font-normal leading-[1.05] tracking-[-0.04em] text-balance md:mt-6">
          Local business leads for your AI agent.
        </h1>
        <p className="mx-auto mt-3 max-w-3xl font-mono text-[clamp(15px,1.5vw,19px)] leading-relaxed text-muted-foreground text-balance md:mt-4">
          One ask from <span className="whitespace-nowrap"><AgentLogos />.</span> plek finds the places, reads their websites, checks the emails and hands back clean rows.
        </p>
      </div>

      <div
        ref={gridRef}
        className="relative order-3 mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:order-2 lg:mt-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-10"
      >
        <Wires paths={paths} />

        <div className="order-2 hidden lg:order-1 lg:mt-14 lg:block">
          <Label>Agent</Label>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={job.agent}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={SWAP}
            >
              <div ref={agentRef} className="flex items-center gap-4 rounded-2xl border border-border-strong bg-card px-5 py-5">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/logos/${job.logo}.svg`} alt="" className="h-7 w-7" />
                </span>
                <div>
                  <p className="text-xl font-medium leading-tight">{job.agent}</p>
                  <p className="font-mono text-sm text-muted-foreground">{job.task}</p>
                </div>
              </div>
              <ul className="mt-5 grid gap-1 md:mt-6">
                {job.steps.map((step, i) => (
                  <Step key={step} text={step} done={i < done} />
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="order-1 flex flex-col items-center lg:order-2 lg:mt-12">
          <div ref={mapRef} className="w-full max-w-[220px] sm:max-w-[340px]">
            <PlekBlock className="w-full" />
          </div>
          <code className="mt-5 max-w-full whitespace-nowrap rounded-xl border border-border-strong bg-card px-3 py-2.5 font-mono text-[11px] sm:px-5 sm:py-3 sm:text-[13px] lg:max-w-none">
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

        <div className="order-3 hidden lg:mt-10 lg:block">
          <div ref={toolsRef} className="grid grid-cols-2 gap-2 sm:gap-3">
            {SOURCES.map((source) => (
              <div
                key={source.name}
                data-tile
                className={cn(
                  "relative flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 sm:grid sm:justify-items-center sm:gap-1.5 sm:py-4 sm:text-center",
                  source.soon && "border-dashed",
                )}
              >
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center", source.soon && "opacity-50")}>
                  {source.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/logos/${source.logo}.svg`} alt="" className="h-7 w-7" />
                  ) : source.icon ? (
                    <source.icon className="h-6 w-6" strokeWidth={1.6} />
                  ) : null}
                </span>
                <span className={cn("text-sm font-medium leading-tight sm:text-base", source.soon && "opacity-50")}>{source.name}</span>
                {source.soon ? (
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground sm:absolute sm:right-2.5 sm:top-2">soon</span>
                ) : null}
              </div>
            ))}
          </div>
          <p className="mt-4 text-center font-mono text-sm text-muted-foreground">Google via DataForSEO · 18M+ open places</p>
          <p className="mt-3 text-center font-mono text-xs text-muted-foreground">
            <span className="text-success">one call</span> · no tool chaining
          </p>
        </div>
      </div>

      <SetupBox className="order-2 mt-8 lg:order-3" />
    </section>
  );
}

/** The black "one line to set up" box, with a copy button. */
export function SetupBox({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-[600px] rounded-[22px] bg-foreground p-2.5 pt-4 text-background", className)}>
      <p className="flex flex-wrap items-center justify-center gap-3 pb-3.5 font-medium">
        One line to set up <AgentLogos dark />
      </p>
      <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-2 pt-3 sm:flex-row sm:items-center sm:gap-3 sm:py-2 sm:pl-5 sm:pr-2">
        <code className="scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-center font-mono text-[11px] min-[400px]:text-[12px] sm:px-0 sm:text-left sm:text-[15px]">
          <span className="hidden text-white/50 sm:inline">$ </span>
          {SETUP_LINE}
        </code>
        <CopyButton value={SETUP_LINE} label="Copy" className="w-full justify-center bg-background px-5 text-foreground hover:bg-background/90 sm:w-auto" />
      </div>
    </div>
  );
}

/** Small spaced-out column heading. */
function Label({ children }: { children: string }) {
  return (
    <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground lg:mb-4">
      {children}
    </p>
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

/** Curves from the agent card to the map and from the map to each tile, measured from the layout. */
function useWires() {
  const grid = useRef<HTMLDivElement>(null);
  const agent = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    const measure = () => {
      if (!grid.current || !agent.current || !map.current || !tools.current) return;
      const origin = grid.current.getBoundingClientRect();
      const box = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { left: r.left - origin.left, right: r.right - origin.left, mid: r.top - origin.top + r.height / 2 };
      };
      const curve = (x1: number, y1: number, x2: number, y2: number) => {
        const bend = (x2 - x1) / 2;
        return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
      };
      const card = box(agent.current);
      const center = box(map.current);
      const tiles = [...tools.current.querySelectorAll("[data-tile]")].map(box).filter((_, i) => i % 2 === 0);
      const into = center.left + (center.right - center.left) * 0.04;
      const out = center.left + (center.right - center.left) * 0.96;
      setPaths([
        curve(card.right, card.mid, into, center.mid),
        ...tiles.flatMap((t) => [curve(out, center.mid, t.left, t.mid - 8), curve(out, center.mid, t.left, t.mid + 8)]),
      ]);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (grid.current) observer.observe(grid.current);
    return () => observer.disconnect();
  }, []);

  return { gridRef: grid, agentRef: agent, mapRef: map, toolsRef: tools, paths };
}

/** The curves, each with an orange pulse running along it. Wide screens only. */
function Wires({ paths }: { paths: string[] }) {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible lg:block">
      {paths.map((d, i) => (
        <g key={`${i}-${d}`}>
          <path className="wire" d={d} />
          <path
            className={cn("pulse", i > 0 && "pulse-in")}
            d={d}
            pathLength={100}
            style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}
          />
        </g>
      ))}
    </svg>
  );
}
