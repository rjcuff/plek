"use client";

import { BadgeCheck, Check, Gauge, Globe, Map, Store, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { SETUP_LINE } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { DotSphere } from "./dot-sphere";

// The hero plays one example job at a time. The agent card and the command change together.
// The hero plays one example job at a time: the role in the headline, the agent card and the command
// change together. Every job uses connectors plek really has (see catalog.py).
const JOBS: { role: string; agent: string; logo: string; task: string; steps: string[]; command: string }[] = [
  {
    role: "local sales team",
    agent: "Claude Code",
    logo: "claude",
    task: "building a lead list",
    steps: ["find roofers in Dallas", "read their websites", "drop dead emails", "save leads.csv"],
    command: 'plek leads "roofer" --near "Dallas, TX"',
  },
  {
    role: "web design prospector",
    agent: "Codex",
    logo: "chatgpt",
    task: "finding redesign clients",
    steps: ["find plumbers in Phoenix", "check every website", "keep old, non-mobile sites", "draft the pitches"],
    command: 'plek leads "plumber" --near "Phoenix, AZ"',
  },
  {
    role: "new-business scout",
    agent: "Cursor",
    logo: "cursor",
    task: "catching new openings",
    steps: ["pull new SF restaurants", "keep this month's openings", "note each owner", "write the intros"],
    command: 'plek new "restaurant" --in "San Francisco"',
  },
  {
    role: "contractor scout",
    agent: "OpenClaw",
    logo: "openclaw",
    task: "checking licenses",
    steps: ["find electricians in Dallas", "match Texas licenses", "flag the expiring ones", "send the shortlist"],
    command: 'plek leads "electrician" --near "Dallas, TX"',
  },
  {
    role: "market researcher",
    agent: "Grok",
    logo: "grok",
    task: "sizing a market",
    steps: ["count gyms around Phoenix", "compare city by city", "check who has a website", "write the report"],
    command: 'plek search "gym" --near "Phoenix, AZ"',
  },
];
const STEP_MS = 900;
const TICKS_PER_JOB = 4 + 4; // four steps, then a pause to read them

type SourceTile = { name: string; logo?: string; icon?: LucideIcon; soon?: boolean };

// Google Maps and Foursquare show their own logos. The rest have none, so they get a plain icon.
const SOURCES: SourceTile[] = [
  { name: "Google Maps", logo: "googlemaps" },
  { name: "Websites", icon: Globe },
  { name: "Site health", icon: Gauge },
  { name: "Owners & licenses", icon: BadgeCheck },
  { name: "New businesses", icon: Store },
  { name: "Open data", icon: Map },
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
  const [reduce, setReduce] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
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
    <section className="relative isolate flex w-full flex-col px-5 pb-12 pt-12 md:px-10 md:pb-16 md:pt-20">
      <div className="hero-pool relative order-1 text-center">
        <a
          href="/catalog/"
          className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-1.5 font-mono text-xs tracking-wide hover:border-foreground sm:px-5 sm:py-2 sm:text-[13px]"
        >
          18M+ US places · pay per result ↗
        </a>
        {/* Always two lines: the size follows the screen width so neither line wraps, even on a phone. */}
        <h1 className="mx-auto mt-5 font-mono text-[clamp(18px,5.9vw,58px)] font-normal leading-[1.08] tracking-[-0.04em] md:mt-6">
          <span className="block whitespace-nowrap">Turn your AI agent into a</span>
          {/* A new key remounts the line, which replays the CSS fade. */}
          <span key={job.role} className="swap-in block whitespace-nowrap">
            {job.role}
          </span>
        </h1>
        <p className="mx-auto mt-3 max-w-3xl font-mono text-[clamp(15px,1.5vw,19px)] leading-relaxed text-muted-foreground text-balance md:mt-4">
          Local business leads, one ask from <span className="whitespace-nowrap"><AgentLogos />.</span> plek finds the places, reads their websites, adds owners, licenses and site health, and hands back clean rows.
        </p>
      </div>

      <div
        className="relative order-3 mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:order-2 lg:mt-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-10"
      >
        <div className="order-2 hidden lg:order-1 lg:mt-14 lg:block">
          <Label>Agent</Label>
          {/* A new key remounts the column, which replays the CSS fade. */}
          <div key={job.agent} className="swap-in">
              <div className="flex items-center gap-4 rounded-2xl border border-border-strong bg-card px-5 py-5">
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
          </div>
        </div>

        <div className="order-1 hidden flex-col items-center lg:order-2 lg:mt-8 lg:flex">
          <DotSphere className="w-full max-w-[340px]" />
          <p key={job.command} className="swap-in mt-2 font-mono text-[13px]">
            <span className="text-muted-foreground">$ </span>
            {job.command}
            <span className={cn("text-success transition-opacity duration-500", done >= 1 ? "opacity-100" : "opacity-0")}> ✓ 200</span>
          </p>
        </div>

        <div className="order-3 hidden lg:mt-10 lg:block">
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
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
          <p className="mt-4 text-center font-mono text-sm text-muted-foreground"><a href="/connectors/" className="hover:text-foreground">11 connectors, one key ↗</a></p>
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
