import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add credit",
  description: "Add credit to your plek balance with a card. Pay per result, no subscription.",
  alternates: { canonical: "/topup/" },
};

export default function TopupLayout({ children }: LayoutProps<"/topup">) {
  return children;
}
