"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { HeroDiagram, ROWS } from "./hero-diagram";
import { useGetKey } from "./get-key";
import { GitHubIcon } from "./icons";
import { cn } from "@/lib/utils";

export const GITHUB = "https://github.com/rjcuff/plek";

// The role in the headline. Each one is a job plek's connectors really do (see catalog.py).
// Short enough to stay clear of the diagram's labels.
export const ROLES = ["local sales team", "web design scout", "opening scout", "contractor scout", "market researcher"];
// The agent shown in the diagram, one per role.
const AGENT_LOGOS = ["claude", "chatgpt", "cursor", "openclaw", "grok"];
const ROLE_MS = 3200;

/** The role showing now. With reduced motion it stays on the first. */
function useRole() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROLES.length), ROLE_MS);
    return () => clearInterval(timer);
  }, []);
  return index;
}

/** The two hero buttons, also used by the closing call to action. */
export function HeroButtons({ dark = false }: { dark?: boolean }) {
  const openSetup = useGetKey();
  return (
    <div className="flex flex-wrap gap-2.5">
      <button
        type="button"
        onClick={openSetup}
        className={
          dark
            ? "flex h-12 items-center gap-2.5 rounded-xl bg-[#f3f3ef] px-5 text-[15px] font-medium text-foreground hover:bg-white"
            : "flex h-14 items-center gap-2.5 rounded-xl bg-foreground px-6 text-[17px] font-medium text-background hover:bg-foreground/85"
        }
      >
        Set up plek <ArrowRight className="h-4 w-4" />
      </button>
      <a
        href={GITHUB}
        className={
          dark
            ? "flex h-12 items-center gap-2.5 rounded-xl border border-white/15 px-5 text-[15px] font-medium text-white hover:border-white/40"
            : "flex h-14 items-center gap-2.5 rounded-xl border border-border bg-card px-6 text-[17px] font-medium hover:border-border-strong"
        }
      >
        <GitHubIcon className="h-[18px] w-[18px]" /> Open source
      </a>
    </div>
  );
}

export function Hero() {
  const index = useRole();
  const role = ROLES[index];
  return (
    <section className="relative isolate overflow-hidden px-6 pb-16 pt-12 md:px-12 lg:min-h-[719px] lg:pb-24">
      {/* A faint dot grid on the right half, fading out toward the text. */}
      <div aria-hidden className="dot-grid absolute inset-y-0 right-0 -z-10 hidden w-3/5 opacity-60 [mask-image:linear-gradient(to_right,transparent,black_40%)] lg:block" />
      {/* treg's hero: three big lines, the middle idea in the pixel face, then two buttons. */}
      <h1 className="relative z-10 text-[clamp(38px,6.4vw,92px)] font-normal leading-[0.98] tracking-[-0.045em]">
        Turn your agent
        <br />
        into a
        {/* One line always, so the buttons never move when the role changes. */}
        <span className="block min-h-[1em] whitespace-nowrap">
          <span key={role} className="swap-in inline-block font-pixel text-[0.84em] tracking-[-0.03em] text-accent sm:text-[1em]">
            {role}
          </span>
        </span>
      </h1>
      <div className="relative z-10 mt-12">
        <HeroButtons />
      </div>
      <div className="hidden lg:block">
        <HeroDiagram agentLogo={AGENT_LOGOS[index]} />
      </div>
      {/* Phones and tablets: the rows alone, no curves. */}
      <ul className="mt-14 grid gap-4 lg:hidden">
        {ROWS.map((row) => (
          <li key={row.label} className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: row.color }} />
            <span className="w-28 shrink-0 text-[17px]">{row.label}</span>
            <span className="flex min-w-0 gap-1.5 overflow-hidden">
              {row.tiles.map((tile, j) => {
                const Icon = tile.icon;
                return (
                  <span key={j} className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card font-mono text-[11px] font-medium", tile.dim && "opacity-45")}>
                    {tile.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/logos/${tile.logo}.svg`} alt="" className="h-[18px] w-[18px]" />
                    ) : Icon ? (
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                    ) : (
                      tile.text
                    )}
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
