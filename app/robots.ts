import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  // Calendars people subscribe to stay open (/calendar/feed/ and business schedules): Google Calendar obeys this file.
  return {
    rules: { userAgent: "*", allow: ["/", "/api/page-sections/"], disallow: ["/api/", "/go", "/l/", "/admin", "/settings", "/studio", "/board", "/new", "/notifications", "/friends", "/people", "/saved", "/calendar$", "/plan/", "/shared/", "/stories/", "/2027/", "/helper"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
