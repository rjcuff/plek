import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Toaster } from "@/components/motion/toast";
import { Footer } from "@/components/site/footer";
import { Nav } from "@/components/site/nav";
import { WaitlistProvider } from "@/components/site/waitlist";
import "./globals.css";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "plek: local business data for AI agents", template: "%s · plek" },
  description:
    "Your agent finds every business in any US city, with emails, phones and socials from their own websites. One key. Pay per result.",
  icons: { icon: "/pin.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen">
        <WaitlistProvider>
          <Nav />
          <main>{children}</main>
          <Footer />
        </WaitlistProvider>
        <Toaster />
      </body>
    </html>
  );
}
