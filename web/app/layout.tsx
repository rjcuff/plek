import type { Metadata } from "next";
import { Geist, Geist_Mono, Geist_Pixel } from "next/font/google";
import { Toaster } from "@/components/motion/toast";
import { Footer } from "@/components/site/footer";
import { Nav } from "@/components/site/nav";
import { GetKeyProvider } from "@/components/site/get-key";
import { PUBLIC_URL } from "@/lib/catalog";
import "./globals.css";

const sans = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const pixel = Geist_Pixel({ variable: "--font-geist-pixel", subsets: ["latin"], weight: "400", adjustFontFallback: false });

const DESCRIPTION =
  "Local business leads for AI agents like Claude, ChatGPT and Cursor. Places from Google Maps and open data, with emails, phones and social profiles, in any US city. Pay per result.";

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_URL),
  title: { default: "Local business leads for AI agents | plek", template: "%s | plek" },
  description: DESCRIPTION,
  applicationName: "plek",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "plek",
    title: "Local business leads for AI agents | plek",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "plek" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${pixel.variable}`}>
      <body className="min-h-screen">
        <GetKeyProvider>
          <Nav />
          {/* The canvas: one 1280px column with hairline sides. Home page bands break out of it to full width. */}
          <main className="mx-auto w-full max-w-[1280px] border-x border-border">{children}</main>
          <Footer />
        </GetKeyProvider>
        <Toaster />
      </body>
    </html>
  );
}
