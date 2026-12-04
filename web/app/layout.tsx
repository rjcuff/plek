import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Toaster } from "@/components/motion/toast";
import { Footer } from "@/components/site/footer";
import { Nav } from "@/components/site/nav";
import { GetKeyProvider } from "@/components/site/get-key";
import { PUBLIC_URL } from "@/lib/catalog";
import "./globals.css";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

const DESCRIPTION =
  "Local business data for AI agents. Find every business in any US city, with emails, phones and social profiles from their own websites. Works with Claude, ChatGPT, Cursor, Grok and OpenClaw. Pay per result.";

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_URL),
  title: { default: "plek: local business data for AI agents", template: "%s | plek" },
  description: DESCRIPTION,
  applicationName: "plek",
  keywords: [
    "local business data",
    "Google Maps API",
    "lead generation API",
    "business email finder",
    "MCP server",
    "AI agent tools",
    "Overture Maps",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "plek",
    title: "plek: local business data for AI agents",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "plek: local business data for AI agents" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen">
        <GetKeyProvider>
          <Nav />
          <main>{children}</main>
          <Footer />
        </GetKeyProvider>
        <Toaster />
      </body>
    </html>
  );
}
