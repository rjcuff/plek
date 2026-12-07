"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { DotSphere } from "./dot-sphere";
import { useGetKey } from "./get-key";
import { GitHubIcon } from "./icons";

export const GITHUB = "https://github.com/rjcuff/plek";

// The role in the headline. Each one is a job plek's connectors really do (see catalog.py).
export const ROLES = ["local sales team", "web design prospector", "new-business scout", "contractor scout", "market researcher"];
const ROLE_MS = 3200;

/** The role showing now. With reduced motion it stays on the first. */
function useRole() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROLES.length), ROLE_MS);
    return () => clearInterval(timer);
  }, []);
  return ROLES[index];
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
  const role = useRole();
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
      <div className="mx-auto mt-12 w-full max-w-[320px] lg:absolute lg:bottom-6 lg:right-16 lg:mt-0 lg:max-w-[360px]">
        <DotSphere className="w-full" />
      </div>
    </section>
  );
}
