import type { Metadata } from "next";
import { CodeBlock } from "@/components/motion/code-block";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/motion/table";
import { PageHead, Section } from "@/components/site/section";
import { endpoints, sources } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Every plek endpoint with its price per result: open map data, live Google Maps places, leads with emails and socials, and email verification. Plus every data source and its license.",
  alternates: { canonical: "/catalog/" },
};

// A made-up record. Every place has these fields whichever source it came from.
const EXAMPLE = `{
  "name": "Trinity Ridge Roofing",
  "source": "overture",
  "address": "…", "city": "Dallas", "region": "TX", "postal_code": "…",
  "phone": "+12145550142",
  "website": "https://trinityridge.example/",
  "category": "roofing",
  "rating": null, "review_count": null,   // filled with source=google
  "emails": ["office@trinityridge.example"],
  "socials": {"facebook": "https://facebook.com/…"},
  "verified_emails": [{"email": "office@trinityridge.example", "status": "valid"}]   // with verify=true
}`;

export default function CatalogPage() {
  return (
    <>
      <PageHead
        label="Catalog"
        title="Everything plek does, and what it costs."
        intro={
          <>
            The same endpoints work through the REST API, the <code className="font-mono text-base">plek</code> CLI and the MCP
            server. Agents can read this as JSON at{" "}
            <a className="link font-mono text-base" href="/v1/catalog">/v1/catalog</a>.
          </>
        }
      />

      <Section label="Endpoints" title="Calls and prices.">
        <div className="overflow-x-auto rounded-xl bg-card border border-border-strong">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Endpoint</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Returns</TableHead>
                <TableHead>MCP tool</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {endpoints.map((e) => (
                <TableRow key={e.id}>
                  <TableCell emphasis className="align-top">
                    {e.title}
                    <span className="mt-1 block font-mono text-xs font-normal text-muted-foreground">
                      {e.method} {e.path}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap align-top font-mono text-[13px]">{e.price}</TableCell>
                  <TableCell className="align-top text-muted-foreground">
                    {e.returns}
                    {e.sources.length ? <span className="mt-1 block text-xs">From {e.sources.join(", ")}</span> : null}
                  </TableCell>
                  <TableCell className="align-top font-mono text-[13px]">{e.mcp_tool}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section
        label="Sources"
        title="Where the data comes from."
        intro="plek picks the source for each call, adds the provider's key on our side, and returns one format. Your agent never handles provider keys."
      >
        <dl className="grid gap-x-10 md:grid-cols-2">
          {sources.map((s) => (
            <div key={s.name} className="border-t border-border py-5">
              <dt className="flex items-baseline justify-between gap-4">
                <span className="font-medium">{s.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{s.license}</span>
              </dt>
              <dd className="mt-1 text-muted-foreground">
                {s.what}
                {s.url ? (
                  <a className="link mt-1 block text-sm" href={s.url} rel="noopener">
                    {s.url.replace("https://", "")}
                  </a>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section label="Record" title="What a lead looks like." intro="A made-up example.">
        <CodeBlock label="lead.json" code={EXAMPLE} />
      </Section>
    </>
  );
}
