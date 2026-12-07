import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One full-width band of the home page. The background runs edge to edge; the content sits in the
 * 1280px canvas with its hairline sides, and a small + marks where the band's top edge meets them.
 */
export function Band({ id, tone = "light", children, className }: { id?: string; tone?: "light" | "alt"; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("bleed scroll-mt-16 border-t border-border", tone === "alt" && "bg-alt")}>
      <div className={cn("cross mx-auto max-w-[1280px] border-x border-border px-6 py-24 md:px-12 md:py-32", className)}>{children}</div>
    </section>
  );
}

/** Section title: big, light, tight, with the accent part in orange. */
export function Title({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-[clamp(38px,4.2vw,60px)] font-normal leading-[1.02] tracking-[-0.04em]", className)}>{children}</h2>;
}

/** The orange part of a title. pixel: in Geist Pixel, for numbers. */
export function Accent({ children, pixel = false }: { children: ReactNode; pixel?: boolean }) {
  return <span className={cn("text-accent", pixel && "font-pixel tracking-[-0.02em]")}>{children}</span>;
}

/** Small print under a panel. */
export function Footnote({ children }: { children: ReactNode }) {
  return <p className="mt-4 font-mono text-[11.5px] leading-[1.6] text-foreground/45">{children}</p>;
}
