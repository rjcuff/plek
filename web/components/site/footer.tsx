import Link from "next/link";
import { Logo } from "./logo";

const COLUMNS = [
  { title: "Product", links: [["Catalog", "/catalog/"], ["Pricing", "/#pricing"], ["Compare", "/compare/"], ["Use cases", "/use-cases/"]] },
  { title: "Developers", links: [["Quickstart", "/quickstart/"], ["API reference", "/docs"], ["Catalog JSON", "/v1/catalog"], ["MCP server", "/mcp/"]] },
  { title: "For agents", links: [["llms.txt", "/llms.txt"], ["skill.md", "/skill.md"], ["install.sh", "/install.sh"]] },
];

export function Footer() {
  return (
    <footer className="mt-28 border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Local business data for AI agents. <i>Plek</i> is Dutch for &ldquo;place&rdquo;. For business-to-business use; follow anti-spam law.
          </p>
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
    </footer>
  );
}
