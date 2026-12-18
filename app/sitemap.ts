import type { MetadataRoute } from "next";
import { PUBLIC_SEO_SITEMAP_PATHS } from "@/lib/seo/public-discovery";

const BASE = "https://aipify.ai";

const PRIORITY: Record<string, number> = {
  "": 1,
  "/sales-partner": 0.9,
  "/growth-partners": 0.8,
  "/knowledge": 0.8,
  "/company": 0.7,
  "/security": 0.7,
  "/how-aipify-works": 0.7,
  "/certified-sales-partner": 0.6,
  "/contact/support": 0.5,
  "/privacy": 0.4,
  "/terms": 0.4,
  "/cookies": 0.3,
  "/dpa": 0.3,
  "/subscription-refund": 0.3,
};

/**
 * Public sitemap — Global SEO & AI Discovery Master V1.
 * Aligns with PUBLIC_SEO_SITEMAP_PATHS / PUBLIC_SITEMAP_PATHS_V10.
 * lastModified omitted so crawlers are not told content changes daily.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_SEO_SITEMAP_PATHS.map((path) => {
    const isArticle = path.startsWith("/knowledge/articles/");
    return {
      url: path ? `${BASE}${path}` : BASE,
      changeFrequency: isArticle || path === "/knowledge" ? "weekly" : path.includes("privacy") || path.includes("terms") || path === "/cookies" || path === "/dpa" ? "monthly" : "weekly",
      priority: PRIORITY[path] ?? (isArticle ? 0.65 : 0.5),
    };
  });
}
