import type { MetadataRoute } from "next";

/**
 * Public crawl policy for aipify.ai — Global SEO & AI Discovery Master V1.
 * Authentication remains the security boundary; robots is not security.
 * Training-crawler consent policy is unchanged.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/privacy",
          "/terms",
          "/cookies",
          "/dpa",
          "/subscription-refund",
          "/sales-partner",
          "/growth-partners",
          "/certified-sales-partner",
          "/contact/support",
          "/company",
          "/security",
          "/how-aipify-works",
          "/knowledge",
          "/knowledge/articles/",
          "/start",
        ],
        disallow: [
          "/api/",
          "/app/",
          "/platform/",
          "/super/",
          "/dashboard/",
          "/partners/",
          "/login",
          "/register",
          "/book-demo",
          "/kompis-web",
          "/sell",
        ],
      },
    ],
    sitemap: "https://aipify.ai/sitemap.xml",
    host: "https://aipify.ai",
  };
}
