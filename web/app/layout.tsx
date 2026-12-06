import type { Metadata } from "next";
import { DM_Mono, Geist_Pixel, Inter } from "next/font/google";
import { Toaster } from "@/components/motion/toast";
import { Footer } from "@/components/site/footer";
import { Nav } from "@/components/site/nav";
import { SmoothScroll } from "@/components/site/smooth-scroll";
import { GetKeyProvider } from "@/components/site/get-key";
import { PUBLIC_URL } from "@/lib/catalog";
import "./globals.css";

const sans = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = DM_Mono({ variable: "--font-dm-mono", subsets: ["latin"], weight: ["400", "500"] });
// Only for the big "plek" wordmark in the footer.
const pixel = Geist_Pixel({ variable: "--font-geist-pixel", subsets: ["latin"], weight: "400" });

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
        <SmoothScroll />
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
