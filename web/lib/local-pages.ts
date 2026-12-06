// The city x category pages under /leads/. Counts come from scripts/export_local_pages.py.
import data from "./local-pages.json";

/** One real business from the open data, as the site shows it. */
export type Sample = { name: string; domain: string; phone: boolean; socials: boolean };

export type LocalPage = {
  slug: string;
  query: string;
  plural: string;
  city: string;
  state: string;
  total: number;
  website: number;
  phone: number;
  samples: Sample[];
};

export const localPages: LocalPage[] = data;

export function findPage(slug: string): LocalPage | undefined {
  return localPages.find((page) => page.slug === slug);
}

/** "roofers" -> "Roofers", "HVAC companies" stays. */
export function title(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function share(part: number, total: number): string {
  return `${Math.round((part / total) * 100)}%`;
}
