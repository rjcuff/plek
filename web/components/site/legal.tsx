import type { ReactNode } from "react";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { PageHead } from "./section";

/** A plain legal page: a heading, a notice (the draft notice unless given) and short sections. */
export function LegalPage({ title, sections, intro }: { title: string; sections: [string, ReactNode][]; intro?: ReactNode }) {
  return (
    <>
      <PageHead
        title={title}
        intro={
          intro ?? <>
            Short draft, December 2026. Questions:{" "}
            <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
          </>
        }
      />
      <div className="mx-auto mt-12 grid max-w-2xl gap-8 px-5 pb-20 md:pb-28">
        {sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="text-lg font-medium">{heading}</h2>
            <div className="mt-2 text-muted-foreground">{body}</div>
          </section>
        ))}
      </div>
    </>
  );
}
