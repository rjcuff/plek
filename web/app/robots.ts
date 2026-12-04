import type { MetadataRoute } from "next";
import { PUBLIC_URL } from "@/lib/catalog";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/v1/", "/mcp/"] },
    sitemap: `${PUBLIC_URL}/sitemap.xml`,
  };
}
