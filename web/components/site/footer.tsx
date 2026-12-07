import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { Mark } from "./logo";

const COLUMNS = [
  { title: "Explore", links: [["Connectors", "/connectors/"], ["Use cases", "/use-cases/"], ["Guides", "/guides/"], ["Leads by city", "/leads/"], ["Catalog", "/catalog/"], ["Pricing", "/#pricing"]] },
  { title: "Build", links: [["Docs", "/quickstart/"], ["API", "/docs"], ["llms.txt", "/llms.txt"], ["skill.md", "/skill.md"], ["Catalog JSON", "/v1/catalog"], ["GitHub ↗", "https://github.com/rjcuff/plek"]] },
  { title: "Company", links: [["Add credit", "/topup/"], ["plekbot", "/bot/"], ["Terms", "/terms/"], ["Privacy", "/privacy/"], ["Support", `mailto:${SUPPORT_EMAIL}`]] },
  { title: "Compare", links: [["plek vs Outscraper", "/compare/"], ["plek vs Apify", "/compare/"], ["plek vs Clay", "/compare/"], ["All comparisons →", "/compare/"]] },
  { title: "Listed on", links: [["Glama ↗", "https://glama.ai/mcp/connectors/com.useplek/plek"], ["MCP Registry ↗", "https://registry.modelcontextprotocol.io/"]] },
];

/** Paths the API serves get a plain <a>, so the static export doesn't try to route them. */
function FooterLink({ label, href }: { label: string; href: string }) {
  const plain = !href.startsWith("/") || href.startsWith("/v1") || href.includes(".") || href === "/docs";
  const className = "text-white/65 transition-colors hover:text-white";
  return plain ? <a className={className} href={href}>{label}</a> : <Link className={className} href={href}>{label}</Link>;
}

export function Footer() {
  return (
    <footer className="bg-night text-white">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 py-16 md:px-12 lg:grid-cols-[1fr_auto]">
        <div>
          <Link href="/" className="flex items-center gap-2 text-[15px] font-medium">
            <Mark className="h-[22px] w-[22px] [&_rect]:fill-white [&_path]:stroke-[#0b0c0b]" />
            plek
          </Link>
          <p className="mt-3 font-mono text-xs text-white/60">100% open source</p>
        </div>
        <div className="grid grid-cols-2 gap-x-14 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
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
      <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-3 px-6 pb-10 font-mono text-xs text-white/45 md:px-12">
        <span>© {new Date().getFullYear()} plek</span>
        <span>
          Built by <a className="text-white/70 hover:text-white" href="https://ryancuff.com">Ryan Cuff</a>
        </span>
      </div>
    </footer>
  );
}
