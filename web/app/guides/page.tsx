import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/site/section";
import { guides } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Guides: local business leads with AI agents",
  description: "Step-by-step guides for building local lead lists with Claude Code, Cursor and other agents: emails, outdated websites, Texas licenses and more.",
  alternates: { canonical: "/guides/" },
};

export default function GuidesPage() {
  return (
    <div className="pb-20 md:pb-28">
      <PageHead title="Guides." intro="Short, copyable walkthroughs for the jobs people use plek for." />
      <ul className="mx-auto mt-12 grid max-w-3xl px-5">
        {guides.map((guide) => (
          <li key={guide.slug} className="border-t border-border py-6 last:border-b">
            <Link href={`/guides/${guide.slug}/`} className="group block">
              <h2 className="text-xl font-medium tracking-tight group-hover:underline group-hover:underline-offset-4">{guide.title}</h2>
              <p className="mt-2 text-muted-foreground">{guide.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
