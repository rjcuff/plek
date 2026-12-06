import type { MetadataRoute } from "next";
import { PUBLIC_URL } from "@/lib/catalog";
import { localPages } from "@/lib/local-pages";

export const dynamic = "force-static";

const PAGES = ["", "catalog/", "use-cases/", "quickstart/", "compare/", "topup/", "terms/", "privacy/", "leads/", "bot/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const main = PAGES.map((page) => ({ url: `${PUBLIC_URL}/${page}`, changeFrequency: "weekly" as const, priority: page ? 0.7 : 1 }));
  const local = localPages.map((page) => ({ url: `${PUBLIC_URL}/leads/${page.slug}/`, changeFrequency: "monthly" as const, priority: 0.5 }));
  return [...main, ...local];
}
