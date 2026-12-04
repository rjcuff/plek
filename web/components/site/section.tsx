import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A page section with a small label on the left, the way a printed report lays out. */
export function Section({ id, label, title, intro, children, className }: {
  id?: string;
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mx-auto mt-24 max-w-6xl px-5 md:mt-32", className)}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 border-t border-border-strong pt-6 md:grid-cols-[180px_minmax(0,1fr)]">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <div>
          <h2 className="max-w-2xl text-3xl font-medium tracking-tight text-balance md:text-[40px] md:leading-[1.1]">{title}</h2>
          {intro ? <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</p> : null}
          <div className="mt-10">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function PageHead({ label, title, intro }: { label: string; title: string; intro: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-16 md:pt-24">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <h1 className="mt-4 max-w-3xl text-4xl font-medium tracking-tight text-balance md:text-6xl">{title}</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{intro}</p>
    </div>
  );
}
