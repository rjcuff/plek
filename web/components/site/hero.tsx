"use client";

import { AtSign, Check, Globe, MailCheck, Map } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/motion/copy-button";
import { TextAnimation } from "@/components/motion/text-animation";
import { SETUP_LINE } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { MapStack } from "./map-stack";

// Three example jobs. The hero plays one at a time: the role in the headline,
// the agent card's steps and the command under the picture all change together.
const SCENES = [
  {
    role: "local lead machine",
    agent: "Claude Code",
    logo: "claude",
    tag: "agent:leads",
    steps: ["find roofers in Dallas", "read their websites", "verify the emails", "wrote leads.csv"],
    command: 'plek leads "roofer" --near "Dallas, TX"',
  },
  {
    role: "local SEO analyst",
    agent: "ChatGPT",
    logo: "chatgpt",
    tag: "agent:seo",
    steps: ["map coffee shops in Austin", "pull ratings and reviews", "rank the weakest five", "drafted the audit"],
    command: 'plek search "coffee shop" --near "Austin, TX"',
  },
  {
    role: "market researcher",
    agent: "Cursor",
    logo: "cursor",
    tag: "agent:research",
    steps: ["count gyms around Phoenix", "compare city by city", "check who has a website", "wrote the report"],
    command: 'plek search "gym" --near "Phoenix, AZ"',
  },
  {
    role: "site scout",
    agent: "Grok",
    logo: "grok",
    tag: "agent:scout",
    steps: ["list cafes in Tampa", "group them by zip code", "find zips with none", "ranked the gaps"],
    command: 'plek search "cafe" --near "Tampa, FL"',
  },
];
const STEP_MS = 800;
const TICKS_PER_SCENE = 4 + 3; // four steps, then a pause

// Sources. Google Maps and Foursquare show their own logos; the rest are plain icons.
const TOOLS = [
  { name: "Google Maps", note: "via DataForSEO", logo: "googlemaps" },
  { name: "Overture", note: "18M+ open places", icon: Map },
  { name: "Websites", note: "emails, socials", icon: Globe },
  { name: "MillionVerifier", note: "email checks", icon: MailCheck },
  { name: "Foursquare", note: "coming soon", logo: "foursquare", soon: true },
  { name: "Social profiles", note: "from each website", icon: AtSign },
];

const AGENTS = ["claude", "chatgpt", "cursor", "grok"];

/** The agents plek works with, as their real logos. On dark, the black logos switch to white. */
export function AgentMarks({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      {AGENTS.map((name) => (
        <span
          key={name}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-md border",
            dark ? "border-white/15 bg-white/5" : "border-border bg-card",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${dark && name !== "claude" ? name + "-white" : name}.svg`} alt={name} className="h-[18px] w-[18px]" />
        </span>
      ))}
    </span>
  );
}

function useTicker() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => setTick((t) => (t + 1) % (SCENES.length * TICKS_PER_SCENE)), STEP_MS);
    return () => clearInterval(timer);
  }, [reduce]);
  // With reduced motion: the first scene, finished, standing still.
  if (reduce) return { scene: SCENES[0], done: 4 };
  return { scene: SCENES[Math.floor(tick / TICKS_PER_SCENE)], done: tick % TICKS_PER_SCENE };
}

export function Hero() {
  const { scene, done } = useTicker();

  return (
    <section className="relative overflow-hidden">

      <div className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-14 md:pt-20">
        <div className="text-center">
          <a
            href="/catalog/"
            className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-1.5 font-mono text-xs sm:text-[13px] hover:border-foreground"
          >
            18M+ US places<span className="hidden sm:inline"> · 4 sources</span> · pay per result ↗
          </a>
          <h1 className="mt-7 font-mono text-[clamp(34px,6vw,72px)] font-normal leading-[1.05] tracking-[-0.04em] text-balance">
            OpenRouter for local data
          </h1>
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-mono text-[clamp(18px,2.4vw,30px)] text-muted-foreground">
            Turn <AgentMarks /> into a
            <span className="text-foreground">
              <TextAnimation variant="scramble" text={scene.role} duration={700} />
              <span className="caret ml-0.5 inline-block w-[2px] bg-foreground align-middle" style={{ height: "1em" }} />
            </span>
          </p>
        </div>

        <div className="relative mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6">
          <Wires />

          {/* agent */}
          <div className="order-2 lg:order-1">
            <p className="mb-3 text-sm text-muted-foreground">Your agent</p>
            <div className="flex items-center gap-4 rounded-xl border border-border-strong bg-card p-4">
              <span className="grid h-12 w-12 place-items-center rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/logos/${scene.logo}.svg`} alt="" className="h-7 w-7" />
              </span>
              <div>
                <p className="text-lg font-medium leading-tight">{scene.agent}</p>
                <p className="font-mono text-sm text-muted-foreground">{scene.tag}</p>
              </div>
            </div>
            <ul className="mt-5 grid gap-1">
              {scene.steps.map((step, i) => (
                <li
                  key={scene.tag + step}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-1 py-2 font-mono text-[15px] transition-opacity duration-300",
                    i < done ? "opacity-100" : "opacity-35",
                  )}
                >
                  <span className="grid h-6 w-6 place-items-center rounded border border-border bg-card">
                    <span className={cn("h-1.5 w-1.5 rounded-full", i < done ? "bg-accent" : "bg-border-strong")} />
                  </span>
                  <span className="flex-1">{step}</span>
                  <Check className={cn("h-4 w-4 text-success transition-opacity", i < done ? "opacity-100" : "opacity-0")} />
                </li>
              ))}
            </ul>
          </div>

          {/* plek */}
          <div className="order-1 flex flex-col items-center lg:order-2">
            <MapStack className="w-full max-w-[400px]" />
            <code className="scrollbar-hide mt-2 max-w-full overflow-x-auto whitespace-nowrap rounded-lg border border-border-strong bg-card px-4 py-2.5 font-mono text-[13px] lg:max-w-none">
              <span className="text-muted-foreground">$ </span>
              {scene.command}
              <span className={cn("text-success transition-opacity", done >= 1 ? "opacity-100" : "opacity-0")}> ✓ 200</span>
            </code>
          </div>

          {/* sources */}
          <div className="order-3">
            <p className="mb-3 text-sm text-muted-foreground">The local toolbelt</p>
            <div className="grid grid-cols-2 gap-3">
              {TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  className={cn(
                    "grid justify-items-center gap-2 rounded-xl border border-border bg-card px-3 py-5 text-center",
                    tool.soon && "border-dashed opacity-60",
                  )}
                >
                  <span className="grid h-9 w-9 place-items-center">
                    {tool.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/logos/${tool.logo}.svg`} alt="" className="h-7 w-7" />
                    ) : (
                      tool.icon && <tool.icon className="h-6 w-6" strokeWidth={1.6} />
                    )}
                  </span>
                  <span className="font-medium leading-tight">{tool.name}</span>
                  <span className="-mt-1 font-mono text-xs text-muted-foreground">{tool.note}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center font-mono text-xs text-muted-foreground">
              <span className="text-success">no scraper setup</span> · one key · call today
            </p>
          </div>
        </div>

        {/* give this to your agent */}
        <div className="mx-auto mt-14 max-w-3xl rounded-2xl bg-foreground p-3 pt-5 text-background">
          <p className="flex flex-wrap items-center justify-center gap-3 pb-4 font-medium">
            Give this to your agent <AgentMarks dark />
          </p>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] py-2 pl-5 pr-2">
            <code className="scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[15px]">
              <span className="text-white/50">$ </span>
              {SETUP_LINE}
            </code>
            <CopyButton value={SETUP_LINE} label="copy" className="bg-background px-5 text-foreground hover:bg-background/90" />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Thin curves from the agent card into plek, and from plek out to each source. Wide screens only. */
function Wires() {
  const out = [70, 150, 230, 310, 390];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 460"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
    >
      <path className="wire" d="M 370 95 C 440 95, 450 230, 520 230" />
      {out.map((y) => (
        <path key={y} className="wire" d={`M 690 230 C 760 230, 760 ${y}, 840 ${y}`} />
      ))}
    </svg>
  );
}
