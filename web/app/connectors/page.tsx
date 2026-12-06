import type { Metadata } from "next";
import { ConnectorGrid } from "@/components/site/connectors";
import { PageHead } from "@/components/site/section";
import { SetupLine } from "@/components/site/setup-line";
import { connectors } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Connectors: every data source behind plek",
  description: "Google Maps, Overture open data, business websites, NPI, Texas licenses, website health, domain age and new businesses. One key, one call, pay per result.",
  alternates: { canonical: "/connectors/" },
};

export default function ConnectorsPage() {
  const live = connectors.filter((c) => c.status === "live").length;
  return (
    <div className="pb-20 md:pb-28">
      <PageHead
        title="Connectors."
        intro={`${live} sources behind one key. plek picks the right ones for each ask, adds every free one at no charge, and returns one clean row per business.`}
      />
      <div className="mt-14 border-y border-border">
        <ConnectorGrid detailed />
      </div>
      <div className="mt-16 px-5">
        <SetupLine />
      </div>
    </div>
  );
}
