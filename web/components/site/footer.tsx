import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { Mark } from "./logo";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Explore", links: [["Connectors", "/connectors/"], ["Use cases", "/use-cases/"], ["Guides", "/guides/"], ["Leads by city", "/leads/"]] },
  { title: "Build", links: [["Docs", "/quickstart/"], ["API", "/docs"], ["llms.txt", "/llms.txt"], ["GitHub", "https://github.com/rjcuff/plek"]] },
  { title: "Company", links: [["Pricing", "/#pricing"], ["Add credit", "/topup/"], ["Terms", "/terms/"], ["Privacy", "/privacy/"]] },
  { title: "Compare", links: [["plek vs Outscraper", "/compare/"], ["plek vs Apify", "/compare/"], ["plek vs Clay", "/compare/"]] },
];

/** Paths the API serves, outside links and mail get a plain <a>; site pages get <Link>. */
function FooterLink({ label, href }: { label: string; href: string }) {
  const plain = !href.startsWith("/") || href.startsWith("/#") || href.includes(".") || href === "/docs";
  const className = "inline-flex items-center gap-1 text-white/65 transition-colors hover:text-white";
  // Links that leave the site get a small Lucide arrow.
  const external = href.startsWith("http");
  return plain ? (
    <a className={className} href={href}>
      {label}
      {external ? <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} /> : null}
    </a>
  ) : (
    <Link className={className} href={href}>{label}</Link>
  );
}

/** treg's footer: brand on the left, link columns on the right, a huge faded wordmark underneath. */
export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-night text-white">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 pt-16 md:px-12 lg:grid-cols-[1fr_auto]">
        <div>
          <Link href="/" className="flex items-center gap-2 text-[15px] font-medium">
            <Mark className="h-[22px] w-[22px] [&_rect]:fill-white [&_path]:stroke-[#0b0c0b]" />
            plek
          </Link>
          <p className="mt-3 font-mono text-xs text-white/60">100% open source</p>
          <a className="mt-6 inline-block font-mono text-xs text-white/45 hover:text-white" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
        </div>
        <div className="grid grid-cols-2 gap-x-16 gap-y-10 sm:grid-cols-4">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/55">{column.title}</h4>
              <ul className="mt-4 grid gap-2.5 text-sm">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    <FooterLink label={label} href={href} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      {/* The wordmark, cut off by the bottom edge. */}
      <p aria-hidden className="pointer-events-none mt-10 select-none text-center font-pixel text-[clamp(120px,24vw,340px)] leading-[0.72] text-white/[0.06]">
        plek
      </p>
    </footer>
  );
}
