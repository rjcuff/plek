import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Building blocks for the home page, following the landing page layout rules:
// the canvas (in app/layout.tsx) sets the width, sections fill it, hairlines divide them.

/** The same small pill above every section heading. */
export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      {children}
    </span>
  );
}

/** Centered header over a full-width body, with a rule under it. */
export function SectionHeader({ pill, title, intro }: { pill: string; title: ReactNode; intro?: ReactNode }) {
  return (
    <div className="w-full border-b border-border px-6 py-16 md:p-24" data-reveal-group>
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
        <span data-reveal><Pill>{pill}</Pill></span>
        <h2 data-reveal className="text-3xl font-medium tracking-tighter text-balance md:text-4xl lg:text-6xl">{title}</h2>
        {intro ? <p data-reveal className="max-w-lg text-base leading-7 text-muted-foreground text-balance">{intro}</p> : null}
      </div>
    </div>
  );
}

/**
 * A 2/4 split on a six column grid: the claim on the left stays put while the
 * evidence on the right goes past. The divider sits on the second cell, so on a
 * phone it turns into a top border.
 */
export function Split({ claim, children }: { claim: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-6">
      <div className="p-8 md:sticky md:top-20 md:col-span-2 md:self-start md:p-10 lg:p-14" data-reveal-group>
        {claim}
      </div>
      <div className="min-w-0 border-t border-border md:col-span-4 md:border-l md:border-t-0">{children}</div>
    </div>
  );
}

/** The claim column: a block title, a short paragraph and mono bullets. */
export function Claim({ title, body, bullets, children }: { title: ReactNode; body: ReactNode; bullets: string[]; children?: ReactNode }) {
  return (
    <>
      <h3 data-reveal className="text-3xl font-medium tracking-tighter text-balance lg:text-4xl">{title}</h3>
      <p data-reveal className="mt-4 text-base leading-7 text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">{body}</p>
      <ul data-reveal className="mt-6 grid gap-1.5 font-mono text-xs text-muted-foreground">
        {bullets.map((bullet) => (
          <li key={bullet}>› {bullet}</li>
        ))}
      </ul>
      {children ? <div data-reveal className="mt-8">{children}</div> : null}
    </>
  );
}

/** An app window: three dots and a title bar, then the content. */
export function Window({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border-strong bg-card", className)}>
      <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-4 py-2.5">
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full border border-border-strong" />
          ))}
        </span>
        <span className="truncate font-mono text-xs text-muted-foreground">{title}</span>
      </div>
      {children}
    </div>
  );
}
