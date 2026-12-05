import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using plek.",
  alternates: { canonical: "/terms/" },
};

// TODO(Ryan): placeholder. Have these reviewed before relying on them.
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      sections={[
        ["Who can use plek", "plek is for business use. You need a valid email address to get an API key, and you're responsible for what is done with your key."],
        ["How you use the data", "plek returns public business information. Use it business to business only, and follow the laws that apply to you, including anti-spam laws like CAN-SPAM and GDPR."],
        ["Billing", "plek is prepaid. Each call reports what it cost, and calls that fail on the provider's side aren't charged. Credit doesn't expire."],
        ["Fair use", "There are rate limits and limits on free credit to keep the service working for everyone. Accounts used to abuse the service can be closed."],
        ["No warranty", "plek is provided as is. Data comes from third parties and public websites and can be incomplete or out of date."],
      ]}
    />
  );
}
