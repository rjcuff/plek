// The catalog, exported from the Python API by scripts/export_catalog.py.
// Prices on the site come from here, so they match what the API charges.
import data from "./catalog.json";

export type Endpoint = {
  id: string;
  title: string;
  method: string;
  path: string;
  params: string;
  price: string;
  price_micro: number;
  unit: string;
  returns: string;
  cli: string;
  mcp_tool: string;
  sources: string[];
};

export type Source = {
  name: string;
  what: string;
  license: string;
  url: string;
  price: string;
  group: string;
  logos: string[];
  icon: string;
  status: string;
};

export const endpoints: Endpoint[] = data.endpoints;
export const connectors: Source[] = data.sources;
export const sources = connectors;

function micro(id: string): number {
  const endpoint = endpoints.find((e) => e.id === id);
  if (!endpoint) throw new Error(`catalog.json has no endpoint ${id}`);
  return endpoint.price_micro;
}

/** Price per unit in micro-dollars (1 USD = 1,000,000). */
export const PRICE = {
  open: micro("places.open"),
  google: micro("places.google"),
  email: micro("leads"),
  verify: micro("leads.verify"),
};

/** 500 micro per unit -> "$0.50", 2000 -> "$2" (price per 1,000 units). */
export function per1k(microPerUnit: number): string {
  const dollars = (microPerUnit * 1000) / 1_000_000;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function money(microTotal: number): string {
  return (microTotal / 1_000_000).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export const PUBLIC_URL = "https://useplek.com";
// Shown in the footer and on the legal pages.
export const SUPPORT_EMAIL = "ryan.cuff@icloud.com";
export const SETUP_LINE = `set up plek - ${PUBLIC_URL}/llms.txt`;
