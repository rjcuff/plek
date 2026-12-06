"use client";

import { CodeBlock } from "@/components/motion/code-block";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { PageHead, Section } from "@/components/site/section";
import { PUBLIC_URL, SETUP_LINE } from "@/lib/catalog";

const BY_HAND = [
  { title: "Install the CLI", body: "Uses uv or pipx, and installs uv if neither is there.", code: `curl -fsSL ${PUBLIC_URL}/install.sh | sh` },
  { title: "Get a key", body: "It comes by email, with $1 of free credit for up to 100 results per call. No card needed.", code: "plek signup you@company.com" },
  { title: "Log in with your key", body: "Keys start with plek_. It's saved to ~/.config/plek/config.json, readable only by you.", code: "plek login" },
  { title: "Search", body: "Open data is the cheapest way to look around. Every paid command prints what it cost.", code: `plek search "dentist" --near "Phoenix, AZ" --source open --limit 20` },
  { title: "Get leads", body: "plek reads each website for emails and social links. Over 50 places runs as a background job, and the CLI waits. Free credit covers 100 per call.", code: `plek leads "dentist" --near "Phoenix, AZ" --source open --limit 100 --csv dentists.csv` },
  { title: "Add credit when you need it", body: "Opens a Stripe page. Credit never expires.", code: "plek topup 20" },
];

export default function QuickstartPage() {
  return (
    <>
      <PageHead
        title="Two minutes to your first list."
        intro="Let your agent set plek up, or do it yourself. Both end with a CSV of local businesses and their emails."
      />

      <Section title="Let your agent do it." intro="Paste this into Claude Code, Codex, Cursor, OpenClaw or any agent with a shell. It reads the instructions, installs the CLI and asks for your key. No key yet? It can get you one.">
        <CodeBlock label="paste into your agent" code={SETUP_LINE} />
      </Section>

      <Section title="CLI, OpenClaw, MCP or plain HTTP.">
        <Tabs defaultValue="cli" variant="underline">
          <TabsList>
            <TabsTrigger value="cli">CLI</TabsTrigger>
            <TabsTrigger value="openclaw">OpenClaw</TabsTrigger>
            <TabsTrigger value="mcp">MCP</TabsTrigger>
            <TabsTrigger value="http">HTTP</TabsTrigger>
          </TabsList>
          <TabsContent value="cli" className="pt-6">
            <ol className="grid gap-8">
              {BY_HAND.map((step, i) => (
                <li key={step.title} className="grid gap-3 md:grid-cols-[48px_1fr]">
                  <span className="text-muted-foreground">{i + 1}</span>
                  <div className="grid gap-3">
                    <div>
                      <h3 className="font-medium">{step.title}</h3>
                      <p className="text-muted-foreground">{step.body}</p>
                    </div>
                    <CodeBlock label="terminal" code={step.code} />
                  </div>
                </li>
              ))}
            </ol>
          </TabsContent>
          <TabsContent value="openclaw" className="grid gap-3 pt-6">
            <p className="text-muted-foreground">
              Install the plek skill so OpenClaw knows when to use it, then the CLI. Your key goes in with plek login,
              or as the skill&apos;s apiKey in ~/.openclaw/openclaw.json.
            </p>
            <CodeBlock
              label="terminal"
              code={`openclaw skills install @plek/plek --global\ncurl -fsSL ${PUBLIC_URL}/install.sh | sh\nplek login`}
            />
          </TabsContent>
          <TabsContent value="mcp" className="grid gap-3 pt-6">
            <p className="text-muted-foreground">
              For agents that speak MCP over HTTP. Tools: search_places, get_leads, start_leads_job, get_job, balance and topup.
            </p>
            <CodeBlock label="terminal" code={`claude mcp add --transport http plek ${PUBLIC_URL}/mcp/ --header "X-Plek-Token: plek_..."`} />
          </TabsContent>
          <TabsContent value="http" className="grid gap-3 pt-6">
            <p className="text-muted-foreground">
              Every paid response has an X-Plek-Cost-Micro header (1 USD = 1,000,000). Full reference at{" "}
              <a className="link" href="/docs">/docs</a>.
            </p>
            <CodeBlock
              label="terminal"
              code={`curl -H "X-Plek-Token: plek_..." \\\n  "${PUBLIC_URL}/v1/leads?q=dentist&near=Phoenix,%20AZ&limit=20&source=open"`}
            />
          </TabsContent>
        </Tabs>
      </Section>
    </>
  );
}
