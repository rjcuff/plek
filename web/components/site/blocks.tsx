import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "@/components/site/reveal";
import { cn } from "@/lib/utils";

// Building blocks for the home page sections.

/** Small spaced-out label above a section. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-center font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">{children}</p>;
}

/** A heading with a thin rule running to the right, over a grid of cards. */
export function CardGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="mt-8 first:mt-0 sm:mt-10">
      <div className="mb-4 flex items-center gap-4">
        <h3 className="shrink-0 text-lg font-medium tracking-tight">{title}</h3>
        <span className="h-px flex-1 bg-border" />
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">{children}</ul>
    </Reveal>
  );
}

/** One card in a group: an icon or logo, a name and one short mono line. */
export function DataCard({ name, note, icon: Icon, logo }: { name: string; note: string; icon?: LucideIcon; logo?: string }) {
  return (
    <li className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3 transition duration-200 hover:-translate-y-0.5 hover:border-border-strong motion-reduce:transform-none sm:flex-row sm:items-center sm:gap-3.5 sm:px-4 sm:py-4">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-background sm:h-10 sm:w-10 sm:rounded-xl">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/logos/${logo}.svg`} alt="" className="h-5 w-5" />
        ) : Icon ? (
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium leading-tight sm:text-base">{name}</span>
        <span className="mt-1 block font-mono text-[11px] leading-snug text-muted-foreground sm:truncate sm:text-xs">{note}</span>
      </span>
    </li>
  );
}

/** A two-column row: heading, text and bullets on one side, a panel on the other. */
export function Split({ id, title, body, bullets, panel, flip = false, children }: {
  id?: string;
  title: ReactNode;
  body: ReactNode;
  bullets: string[];
  panel: ReactNode;
  flip?: boolean;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-24 border-t border-border px-5 py-14 md:py-28">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <Reveal className={cn(flip && "lg:order-2")}>
          <h2 className="text-4xl font-medium tracking-tight text-balance md:text-5xl md:leading-[1.05]">{title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">{body}</p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
            {bullets.map((bullet) => (
              <li key={bullet}>› {bullet}</li>
            ))}
          </ul>
          {children}
        </Reveal>
        <Reveal delay={0.12} className={cn("min-w-0", flip && "lg:order-1")}>{panel}</Reveal>
      </div>
    </section>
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
