import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add lead generation to Claude, ChatGPT or Cursor in one line",
  description:
    "Set up plek in two minutes: paste one line into your agent, or install the CLI, add the MCP server, or call the HTTP API with your key.",
  alternates: { canonical: "/quickstart/" },
};

export default function QuickstartLayout({ children }: LayoutProps<"/quickstart">) {
  return children;
}
