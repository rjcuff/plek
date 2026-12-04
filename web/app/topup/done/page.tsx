import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/site/section";

export const metadata: Metadata = { title: "Payment received", robots: { index: false } };

export default function TopupDonePage() {
  return (
    <>
      <PageHead
        title="Thanks, you're topped up."
        intro="Your credit shows up within a few seconds. Ask your agent to run plek balance to see it."
      />
      <p className="mt-8 text-center">
        <Link className="link underline underline-offset-4" href="/quickstart/">
          Back to the quickstart
        </Link>
      </p>
    </>
  );
}
