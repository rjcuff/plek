import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/motion/copy-button";
import { GetKeyButton } from "@/components/site/get-key";
import { findGuide, guides } from "@/lib/guides";

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = findGuide((await params).slug);
  if (!guide) return {};
  return { title: guide.title, description: guide.description, alternates: { canonical: `/guides/${guide.slug}/` } };
}

/** Something to copy: a prompt for the agent, or a command. */
function Copyable({ text, mono }: { text: string; mono?: boolean }) {
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border-strong bg-card p-4 sm:flex-row sm:items-center">
      <p className={mono ? "scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-sm" : "flex-1 font-mono text-sm leading-relaxed"}>{text}</p>
      <CopyButton value={text} label="Copy" className="self-start sm:self-center" />
    </div>
  );
}

export default async function GuidePage({ params }: Props) {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  const others = guides.filter((g) => g.slug !== guide.slug);

  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-16 md:pb-28 md:pt-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <Link href="/guides/" className="hover:text-foreground">Guides</Link>
      </p>
      <h1 className="mt-4 text-4xl font-medium tracking-tight text-balance md:text-5xl">{guide.title}</h1>
      <p className="mt-5 text-lg text-muted-foreground">{guide.intro}</p>

      <ol className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-12">
        {guide.steps.map((step, i) => (
          <li key={step.heading} className="min-w-0">
            <h2 className="flex items-baseline gap-3 text-2xl font-medium tracking-tight">
              <span className="font-mono text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
              {step.heading}
            </h2>
            <p className="mt-3 leading-7 text-muted-foreground">{step.body}</p>
            {step.prompt ? <Copyable text={step.prompt} /> : null}
            {step.code ? <Copyable text={step.code} mono /> : null}
          </li>
        ))}
      </ol>

      <div className="mt-16 flex flex-wrap items-center gap-4 border-t border-border pt-10">
        <p className="flex-1 text-lg font-medium">Try it with $1 of free credit.</p>
        <GetKeyButton />
      </div>

      <h2 className="mt-16 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">More guides</h2>
      <ul className="mt-4 grid gap-3">
        {others.map((g) => (
          <li key={g.slug}>
            <Link className="link underline underline-offset-4" href={`/guides/${g.slug}/`}>{g.title}</Link>
          </li>
        ))}
      </ul>
    </article>
  );
}
