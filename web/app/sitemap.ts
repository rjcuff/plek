import type { MetadataRoute } from "next";
import { PUBLIC_URL } from "@/lib/catalog";

export const dynamic = "force-static";

const PAGES = ["", "catalog/", "use-cases/", "quickstart/", "compare/", "topup/", "terms/", "privacy/"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: `${PUBLIC_URL}/${page}`, changeFrequency: "weekly", priority: page ? 0.7 : 1 }));
}
