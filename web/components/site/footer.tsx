import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { Logo } from "./logo";

const COLUMNS = [
  { title: "Product", links: [["Connectors", "/connectors/"], ["Catalog", "/catalog/"], ["Pricing", "/#pricing"], ["Add credit", "/topup/"], ["Compare", "/compare/"], ["Use cases", "/use-cases/"], ["Guides", "/guides/"], ["Leads by city", "/leads/"]] },
  { title: "Developers", links: [["Quickstart", "/quickstart/"], ["API reference", "/docs"], ["Catalog JSON", "/v1/catalog"], ["MCP setup", "/quickstart/"], ["plek on Glama", "https://glama.ai/mcp/connectors/com.useplek/plek"]] },
  { title: "For agents", links: [["llms.txt", "/llms.txt"], ["skill.md (OpenClaw)", "/skill.md"], ["install.sh", "/install.sh"]] },
];

/** Paths the API serves get a plain <a>, so the static export doesn't try to route them. */
function FooterLink({ label, href }: { label: string; href: string }) {
  const served = href.startsWith("/v1") || href.startsWith("/mcp") || href.includes(".") || href === "/docs";
  return served ? <a className="link" href={href}>{label}</a> : <Link className="link" href={href}>{label}</Link>;
}

export function Footer() {
  return (
    <footer className="border-t border-border">
      {/* Brand on the left, link columns on the right: the same 2/4 split as the page. */}
      <div className="grid grid-cols-1 md:grid-cols-6">
        <div className="flex flex-col justify-between gap-8 p-8 md:col-span-2 md:p-10 lg:p-14">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">
              Local business leads for AI agents. Places, emails, phones and social profiles for any US city.
            </p>
          </div>
          <a className="link font-mono text-xs" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-3 md:col-span-4 md:border-l md:border-t-0">
          {COLUMNS.map((column) => (
            <div key={column.title} className="bg-background p-8 last:col-span-2 sm:last:col-span-1 md:p-10">
              <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{column.title}</h4>
              <ul className="mt-5 grid gap-2.5 text-sm">
                {column.links.map(([label, href]) => (
                  <li key={href}>
                    <FooterLink label={label} href={href} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-8 py-5 font-mono text-xs text-muted-foreground md:px-10 lg:px-14">
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          <span>© {new Date().getFullYear()} plek</span>
          <Link className="link" href="/terms/">Terms</Link>
          <Link className="link" href="/privacy/">Privacy</Link>
          <a className="link" href="https://github.com/rjcuff/plek">GitHub</a>
        </span>
        <span>
          Built by <a className="link" href="https://ryancuff.com">Ryan Cuff</a>
        </span>
      </div>
    </footer>
  );
}
