import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { SUPPORT_EMAIL } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "plekbot",
  description: "What plekbot is, what it reads and how to block it.",
  alternates: { canonical: "/bot/" },
};

// The page linked from plekbot's User-Agent, for site owners who see it in their logs.
export default function BotPage() {
  return (
    <LegalPage
      title="plekbot"
      intro="The crawler behind plek's contact details."
      sections={[
        ["What it is", "plekbot visits a business's own website when a plek customer asks for that business's contact details. It reads a few public pages, like the home and contact pages, for emails, phone numbers and social links."],
        ["What it respects", "plekbot reads robots.txt first and skips anything it disallows. It fetches only a handful of pages per site."],
        ["How to block it", "Add these two lines to your robots.txt: \"User-agent: plekbot\" and \"Disallow: /\"."],
        ["Questions", `Email ${SUPPORT_EMAIL} and we'll answer, or remove your site on request.`],
      ]}
    />
  );
}
