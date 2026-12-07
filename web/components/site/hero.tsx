"use client";

import { ArrowRight, ArrowUpRight, BadgeCheck, CalendarClock, Check, Gauge, Globe, MailCheck, Map, Stethoscope, Store, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { TextAnimation } from "@/components/motion/text-animation";
import { SETUP_LINE } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { DotSphere } from "./dot-sphere";
import { useGetKey } from "./get-key";
import { GitHubIcon } from "./icons";

export const GITHUB = "https://github.com/rjcuff/plek";

type Tool = { name: string; logo?: string; icon?: LucideIcon };
const T = {
  maps: { name: "Google Maps", logo: "googlemaps" },
  open: { name: "Open data", icon: Map },
  web: { name: "Websites", icon: Globe },
  mail: { name: "Mail check", icon: MailCheck },
  social: { name: "Socials", logo: "instagram" },
  npi: { name: "Owners", icon: Stethoscope },
  tdlr: { name: "TX licenses", icon: BadgeCheck },
  health: { name: "Site health", icon: Gauge },
  tech: { name: "Site tech", logo: "wordpress" },
  age: { name: "Domain age", icon: CalendarClock },
  fresh: { name: "New openings", icon: Store },
} satisfies Record<string, Tool>;

// One example job per role. The role, agent, steps, toolbelt and command change together.
// Every job uses connectors plek really has (see catalog.py).
const JOBS: { role: string; agent: string; logo: string; tag: string; belt: string; tools: Tool[]; steps: string[]; command: string }[] = [
  {
    role: "local sales team", agent: "Claude Code", logo: "claude", tag: "agent:sales", belt: "sales",
    tools: [T.maps, T.web, T.mail, T.social, T.npi, T.tdlr],
    steps: ["find roofers in Dallas", "read their websites", "drop dead emails", "saved leads.csv"],
    command: 'plek leads "roofer" --near "Dallas, TX"',
  },
  {
    role: "web design prospector", agent: "Codex", logo: "chatgpt", tag: "agent:design", belt: "web design",
    tools: [T.health, T.tech, T.age, T.maps, T.web, T.mail],
    steps: ["find plumbers in Phoenix", "check every website", "keep old, non-mobile sites", "drafted the pitches"],
    command: 'plek leads "plumber" --near "Phoenix, AZ"',
  },
  {
    role: "new-business scout", agent: "Cursor", logo: "cursor", tag: "agent:openings", belt: "openings",
    tools: [T.fresh, T.npi, T.maps, T.web, T.social, T.age],
    steps: ["pull new SF restaurants", "keep this month's openings", "note each owner", "wrote the intros"],
    command: 'plek new "restaurant" --in "San Francisco"',
  },
  {
    role: "contractor scout", agent: "OpenClaw", logo: "openclaw", tag: "agent:trades", belt: "trades",
    tools: [T.tdlr, T.maps, T.web, T.mail, T.health, T.social],
    steps: ["find electricians in Dallas", "match Texas licenses", "flag the expiring ones", "sent the shortlist"],
    command: 'plek leads "electrician" --near "Dallas, TX"',
  },
  {
    role: "market researcher", agent: "Grok", logo: "grok", tag: "agent:research", belt: "research",
    tools: [T.open, T.maps, T.web, T.health, T.age, T.social],
    steps: ["count gyms around Phoenix", "compare city by city", "check who has a website", "wrote the report"],
    command: 'plek search "gym" --near "Phoenix, AZ" --source open',
  },
];
const STEP_MS = 900;
const TICKS_PER_JOB = 4 + 4; // four steps, then a pause to read them

const AGENTS = [
  { name: "Claude", logo: "claude" },
  { name: "ChatGPT", logo: "chatgpt" },
  { name: "Cursor", logo: "cursor" },
  { name: "Grok", logo: "grok" },
  { name: "OpenClaw", logo: "openclaw" },
];
// Logos in color look right on dark too; the black ones have a white file for dark.
const COLOR_LOGOS = new Set(["claude", "openclaw"]);

/** The agents plek works with, as small logo tiles. */
export function AgentLogos({ dark = false, size = "md" }: { dark?: boolean; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      {AGENTS.map(({ name, logo }) => (
        <span
          key={logo}
          title={name}
          className={cn(
            "grid place-items-center rounded-md border",
            size === "sm" ? "h-6 w-6" : "h-7 w-7 sm:h-8 sm:w-8",
            dark ? "border-white/15 bg-white/10" : "border-border bg-card",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${dark && !COLOR_LOGOS.has(logo) ? `${logo}-white` : logo}.svg`} alt={name} className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </span>
      ))}
    </span>
  );
}

/** Which job is showing and how many of its steps are done. Reduced motion: the first job, finished. */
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

/** The two buttons used by the closing call to action. */
export function HeroButtons({ dark = false }: { dark?: boolean }) {
  const openSetup = useGetKey();
  return (
    <div className="flex flex-wrap gap-2.5">
      <button
        type="button"
        onClick={openSetup}
        className={cn(
          "flex h-12 items-center gap-2.5 rounded-xl px-5 text-[15px] font-medium",
          dark ? "bg-[#f3f3ef] text-foreground hover:bg-white" : "bg-foreground text-background hover:bg-foreground/85",
        )}
      >
        Set up plek <ArrowRight className="h-4 w-4" />
      </button>
      <a
        href={GITHUB}
        className={cn(
          "flex h-12 items-center gap-2.5 rounded-xl border px-5 text-[15px] font-medium",
          dark ? "border-white/15 text-white hover:border-white/40" : "border-border bg-card hover:border-border-strong",
        )}
      >
        <GitHubIcon className="h-[18px] w-[18px]" /> Open source
      </a>
    </div>
  );
}

/** The black "Give this to your agent" box with the one setup line. */
function SetupBox() {
  return (
    <div className="mx-auto w-full max-w-[570px] rounded-[22px] bg-black p-2 pt-4 text-white shadow-[0_24px_60px_-24px_rgb(16_17_15/0.6)]">
      <p className="flex flex-wrap items-center justify-center gap-2.5 px-3 text-[15px] font-medium">
        Give this to your agent <AgentLogos dark size="sm" />
      </p>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.08] py-2 pl-4 pr-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[13px] text-white/90">
          <span className="text-white/45">$ </span>
          {SETUP_LINE}
        </code>
        <CopyButton value={SETUP_LINE} label="copy" className="h-10 rounded-xl bg-white px-6 font-mono text-[13px] text-foreground hover:bg-white/90" />
      </div>
    </div>
  );
}

export function Hero() {
  const { job, done } = useJob();
  return (
    <section className="hero-bg bleed relative isolate overflow-hidden">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-5 pb-16 pt-12 text-center md:px-8 md:pb-20 md:pt-20">
        <a
          href="/connectors/"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-1.5 font-mono text-[12px] tracking-wide hover:border-border-strong sm:px-5 sm:py-2 sm:text-[13px]"
        >
          18M+ US places · 11 connectors · open source <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
        <h1 className="mt-6 font-mono text-[clamp(30px,4vw,50px)] font-normal leading-[1.1] tracking-[-0.03em]">Local leads for agents</h1>
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[clamp(17px,1.9vw,25px)] tracking-[-0.02em]">
          <span className="text-foreground/55">Turn</span>
          <AgentLogos size="sm" />
          <span className="text-foreground/55">into</span>
          <span>
            a{" "}
            <TextAnimation key={job.role} variant="reveal" split="word" stagger={0.07} blur={8} yOffset="35%" className="inline-block" text={job.role.charAt(0).toUpperCase() + job.role.slice(1)} />
          </span>
        </p>

        {/* Mobile: the setup box comes right after the headline. */}
        <div className="mt-10 w-full lg:hidden">
          <SetupBox />
        </div>

        <div className="relative mt-12 grid w-full grid-cols-[minmax(0,1fr)] items-center gap-10 text-left lg:mt-10 lg:grid-cols-[300px_1fr_320px] lg:gap-6">

          <div className="order-2 lg:order-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground/50">Agent</p>
            {/* The boxes stay put when the job changes; only what's inside them fades in (keyed). */}
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-border bg-card/90 px-5 py-5 shadow-[0_10px_30px_-18px_rgb(16_17_15/0.25)]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-border bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img key={job.logo} src={`/logos/${job.logo}.svg`} alt="" className="swap-in h-7 w-7" />
              </span>
              <span key={job.agent} className="swap-in">
                <span className="block text-[17px] font-medium">{job.agent}</span>
                <span className="mt-0.5 block font-mono text-[12px] text-foreground/70">{job.tag}</span>
              </span>
            </div>
            <ul className="mt-6 grid gap-4">
              {job.steps.map((step, i) => (
                <li key={i} className={cn("flex items-center gap-3 font-mono text-[13.5px] transition-colors duration-300", i < done ? "text-foreground/80" : "text-foreground/30")}>
                  <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded border bg-card", i < done ? "border-accent/40" : "border-border")}>
                    <span className={cn("h-1.5 w-1.5 rounded-full transition-colors", i < done ? "bg-accent" : "bg-border-strong")} />
                  </span>
                  <span key={step} className="swap-in flex-1">{step}</span>
                  {i < done ? <Check className="h-3.5 w-3.5 text-success" /> : null}
                </li>
              ))}
            </ul>
          </div>

          <div className="order-1 flex flex-col items-center gap-8 lg:order-2">
            <DotSphere className="w-full max-w-[300px]" />
            <code className="w-[470px] max-w-full overflow-x-auto whitespace-nowrap rounded-xl border border-border bg-card/90 px-4 py-2.5 text-center font-mono text-[12.5px]">
              <span className="text-accent">$ </span>
              <span key={job.command} className="swap-in inline-block">
                {job.command} <span className="text-success">✓ 200</span>
              </span>
            </code>
          </div>

          <div className="order-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
              <span key={job.belt} className="swap-in inline-block">The {job.belt} toolbelt</span>
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-2.5">
              {job.tools.map(({ name, logo, icon: Icon }, i) => (
                <li key={i} className="rounded-2xl border border-border bg-card/90 px-3 py-4 text-center text-[15px] shadow-[0_8px_24px_-18px_rgb(16_17_15/0.3)]">
                  <span key={name} className="swap-in flex flex-col items-center gap-2">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/logos/${logo}.svg`} alt="" className="h-7 w-7" />
                  ) : Icon ? (
                    <Icon className="h-7 w-7" strokeWidth={1.6} />
                  ) : null}
                  {name}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-center font-mono text-[13px] text-foreground/60">+11 connectors</p>
            <p className="mt-2 text-center font-mono text-[11.5px] text-foreground/45">
              <span className="text-success">no API keys</span> · pay per result
            </p>
          </div>
        </div>

        <div className="mt-14 hidden w-full lg:block">
          <SetupBox />
        </div>
      </div>
    </section>
  );
}
