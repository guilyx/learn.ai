import type { MetadataRoute } from "next";

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** The course is public; accounts, admin and APIs aren't for crawlers. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/account", "/notifications", "/projects", "/auth/", "/email/", "/signin"] }],
    sitemap: `${site}/sitemap.xml`,
  };
}
