import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/motion/copy-button";
import { GetKeyButton } from "@/components/site/get-key";
import { SetupLine } from "@/components/site/setup-line";
import { PRICE, money, per1k } from "@/lib/catalog";
import { findPage, localPages, share, title } from "@/lib/local-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return localPages.map((page) => ({ slug: page.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug);
  if (!page) return {};
  return {
    title: `${title(page.plural)} in ${page.city}, ${page.state}: lead list with emails and phones`,
    description: `${page.total.toLocaleString("en-US")} ${page.plural} in and around ${page.city}, ${page.state}. Have your AI agent pull them with phones, websites and emails from their sites. Pay per result, $1 free.`,
    alternates: { canonical: `/leads/${page.slug}/` },
  };
}

export default async function LocalLeadsPage({ params }: Props) {
  const page = findPage((await params).slug);
  if (!page) notFound();

  const place = `${page.city}, ${page.state}`;
  // One call returns up to 700, so big cities say "up to 700".
  const count = Math.min(page.total, 700);
  const which = page.total > 700 ? `up to 700 ${page.plural}` : `every ${page.query}`;
  const prompt = `Use plek open data to find ${which} in ${place} with an email and save them to ${page.slug}.csv.`;
  // Worst case: every place, plus an email found on every one.
  const atMost = money(count * (PRICE.open + PRICE.email));
  const sameKind = localPages.filter((p) => p.query === page.query && p.slug !== page.slug);
  const sameCity = localPages.filter((p) => p.city === page.city && p.slug !== page.slug);

  return (
    <div className="mx-auto max-w-4xl px-5 py-16 md:py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Local leads · {place}</p>
      <h1 className="mt-4 text-4xl font-medium tracking-tight text-balance md:text-6xl">
        {title(page.plural)} in {place}
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        The open map data has <b className="font-medium text-foreground">{page.total.toLocaleString("en-US")} {page.plural}</b>{" "}
        in and around {page.city}. Ask your AI agent and plek hands them back as rows, with emails and social profiles
        read from each business&apos;s own website.
      </p>

      <ul className="mt-10 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          [page.total.toLocaleString("en-US"), "places"],
          [share(page.website, page.total), "have a website"],
          [share(page.phone, page.total), "have a phone"],
        ].map(([value, label]) => (
          <li key={label} className="rounded-2xl border border-border bg-card p-4">
            <span className="block font-mono text-2xl font-medium tracking-tight sm:text-3xl">{value}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 text-2xl font-medium tracking-tight">A few of them</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {page.samples.map((sample) => (
          <li key={sample.name} className="rounded-xl border border-border bg-card px-4 py-3">
            <span className="block truncate text-sm">{sample.name}</span>
            <span className="block truncate font-mono text-xs text-muted-foreground">{sample.domain}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">
        Your agent gets each one as a row: address, phone, website, and the emails and social profiles on their site.
      </p>

      <h2 className="mt-14 text-2xl font-medium tracking-tight">Ask your agent</h2>
      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border-strong bg-card p-4 sm:flex-row sm:items-center">
        <p className="flex-1 font-mono text-sm">{prompt}</p>
        <CopyButton value={prompt} label="Copy" className="self-start sm:self-center" />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Places cost {per1k(PRICE.open)} per 1,000, and emails {per1k(PRICE.email)} per 1,000 only when one is found. {page.total > 700 ? "The first" : "All"}{" "}
        {count.toLocaleString("en-US")} would cost at most {atMost}. Failed calls are free.
      </p>

      <h2 className="mt-14 text-2xl font-medium tracking-tight">Set up plek</h2>
      <p className="mt-2 text-muted-foreground">Paste this line into Claude, ChatGPT, Cursor or any agent. Your key comes with $1 free.</p>
      <div className="mt-4 [&>div]:mx-0">
        <SetupLine />
      </div>
      <div className="mt-6">
        <GetKeyButton size="lg">Get a free key</GetKeyButton>
      </div>

      <nav className="mt-16 grid gap-10 border-t border-border pt-10 sm:grid-cols-2">
        <div>
          <h2 className="font-medium">{title(page.plural)} in other cities</h2>
          <ul className="mt-3 grid gap-1.5 text-sm text-muted-foreground">
            {sameKind.slice(0, 12).map((p) => (
              <li key={p.slug}>
                <a href={`/leads/${p.slug}/`} className="hover:text-foreground">{p.city}, {p.state}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-medium">More leads in {page.city}</h2>
          <ul className="mt-3 grid gap-1.5 text-sm text-muted-foreground">
            {sameCity.slice(0, 12).map((p) => (
              <li key={p.slug}>
                <a href={`/leads/${p.slug}/`} className="hover:text-foreground">{title(p.plural)}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </div>
  );
}
