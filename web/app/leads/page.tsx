import type { Metadata } from "next";
import { PageHead } from "@/components/site/section";
import { localPages, title } from "@/lib/local-pages";

export const metadata: Metadata = {
  title: "Local business lead lists by city for AI agents",
  description:
    "Lead lists for roofers, plumbers, dentists, lawyers, med spas and more in Houston, Dallas, Phoenix, Atlanta and Miami, ready for your AI agent to pull with emails and phones.",
  alternates: { canonical: "/leads/" },
};

// One block per business type, linking to its city pages.
const kinds = [...new Set(localPages.map((page) => page.plural))];

export default function LeadsIndexPage() {
  return (
    <>
      <PageHead title="Local leads by city." intro="Pick a business type and a city to see how many there are and the prompt that gets them." />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-4">
        {kinds.map((kind) => (
          <section key={kind}>
            <h2 className="font-medium">{title(kind)}</h2>
            <ul className="mt-3 grid gap-1.5 text-sm text-muted-foreground">
              {localPages
                .filter((page) => page.plural === kind)
                .map((page) => (
                  <li key={page.slug}>
                    <a href={`/leads/${page.slug}/`} className="hover:text-foreground">{page.city}, {page.state}</a>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
