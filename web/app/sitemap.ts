import type { MetadataRoute } from "next";
import { PUBLIC_URL } from "@/lib/catalog";
import { guides } from "@/lib/guides";
import { localPages } from "@/lib/local-pages";

export const dynamic = "force-static";

const PAGES = ["", "catalog/", "use-cases/", "quickstart/", "compare/", "topup/", "terms/", "privacy/", "leads/", "bot/", "guides/", "connectors/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const main = PAGES.map((page) => ({ url: `${PUBLIC_URL}/${page}`, changeFrequency: "weekly" as const, priority: page ? 0.7 : 1 }));
  const local = localPages.map((page) => ({ url: `${PUBLIC_URL}/leads/${page.slug}/`, changeFrequency: "monthly" as const, priority: 0.5 }));
  const howTo = guides.map((guide) => ({ url: `${PUBLIC_URL}/guides/${guide.slug}/`, changeFrequency: "monthly" as const, priority: 0.6 }));
  return [...main, ...howTo, ...local];
}
