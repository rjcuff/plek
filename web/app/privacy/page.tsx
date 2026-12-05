import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What plek stores about you and why.",
  alternates: { canonical: "/privacy/" },
};

// TODO(Ryan): placeholder. Have this reviewed before relying on it.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      sections={[
        ["What we store", "Your email address, your balance, a hash of each API key (never the key itself), and a log of each call: the search, the place, how many results and what it cost."],
        ["Payments", "Card payments go through Stripe. plek never sees or stores your card number."],
        ["Email", "We send your API key by email through Resend. We don't send marketing email."],
        ["Sharing", "We don't sell your data. Providers see the searches needed to answer them, not who you are."],
        ["Deleting your account", "Email us and we'll delete your account and its call history."],
      ]}
    />
  );
}
