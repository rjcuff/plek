import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A centered page section: title, optional intro, then the content. */
export function Section({ id, title, intro, children, className }: {
  id?: string;
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mx-auto mt-24 max-w-5xl scroll-mt-24 px-5 md:mt-32", className)}>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-medium tracking-tight text-balance md:text-[40px] md:leading-[1.1]">{title}</h2>
        {intro ? <p className="mt-4 text-lg text-muted-foreground text-balance">{intro}</p> : null}
      </div>
      <div className="mt-10 md:mt-12">{children}</div>
    </section>
  );
}

export function PageHead({ title, intro }: { title: string; intro: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-16 text-center md:pt-24">
      <h1 className="text-4xl font-medium tracking-tight text-balance md:text-6xl">{title}</h1>
      <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground text-balance">{intro}</p>
    </div>
  );
}
