import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/go", "/l/", "/admin", "/settings", "/studio", "/board", "/new", "/notifications", "/friends", "/people", "/saved", "/plan/", "/shared/", "/stories/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
