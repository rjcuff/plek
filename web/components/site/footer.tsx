import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { Logo } from "./logo";

const COLUMNS = [
  { title: "Product", links: [["Catalog", "/catalog/"], ["Pricing", "/#pricing"], ["Add credit", "/topup/"], ["Compare", "/compare/"], ["Use cases", "/use-cases/"], ["Leads by city", "/leads/"]] },
  { title: "Developers", links: [["Quickstart", "/quickstart/"], ["API reference", "/docs"], ["Catalog JSON", "/v1/catalog"], ["MCP server", "/mcp/"]] },
  { title: "For agents", links: [["llms.txt", "/llms.txt"], ["skill.md (OpenClaw)", "/skill.md"], ["install.sh", "/install.sh"]] },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border md:mt-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Places, emails and social profiles for any US city, ready for your agent.
          </p>
          <a className="link mt-3 inline-block text-sm" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h4 className="mb-3 text-sm text-muted-foreground">{column.title}</h4>
            <ul className="grid gap-2 text-sm">
              {column.links.map(([label, href]) => (
                <li key={href}>
                  {/* Plain <a> for paths the API serves, so the static export doesn't try to route them. */}
                  {href.startsWith("/v1") || href.startsWith("/mcp") || href.includes(".") || href === "/docs" ? (
                    <a className="link" href={href}>{label}</a>
                  ) : (
                    <Link className="link" href={href}>{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 border-t border-border px-5 py-6 text-xs text-muted-foreground">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span>© {new Date().getFullYear()} plek</span>
          <Link className="link" href="/terms/">Terms</Link>
          <Link className="link" href="/privacy/">Privacy</Link>
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span>
            Built by <a className="link" href="https://ryancuff.com">Ryan Cuff</a>
          </span>
        </span>
      </div>
      {/* The big pixel wordmark along the bottom edge, cut off by the page end. */}
      <div aria-hidden className="pointer-events-none mx-auto h-[13vw] max-w-6xl select-none overflow-hidden px-5 md:h-[120px]">
        <p className="font-pixel text-[26vw] leading-[0.8] text-foreground/[0.06] md:text-[240px]">plek</p>
      </div>
    </footer>
  );
}
