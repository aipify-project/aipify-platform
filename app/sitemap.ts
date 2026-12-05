import type { MetadataRoute } from "next";

const BASE = "https://aipify.ai";

/**
 * Public sitemap — Public Customer Journey V10 indexable set.
 * Aligns with PUBLIC_SITEMAP_PATHS_V10. No APP, Platform, auth, or intentional noindex hubs.
 * lastModified omitted so crawlers are not told content changes daily.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<{
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  }> = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/sales-partner", priority: 0.9, changeFrequency: "weekly" },
    { path: "/kompis-web", priority: 0.8, changeFrequency: "weekly" },
    { path: "/privacy", priority: 0.4, changeFrequency: "monthly" },
    { path: "/terms", priority: 0.4, changeFrequency: "monthly" },
    { path: "/growth-partners", priority: 0.7, changeFrequency: "weekly" },
    { path: "/certified-sales-partner", priority: 0.7, changeFrequency: "weekly" },
    { path: "/contact/support", priority: 0.5, changeFrequency: "monthly" },
  ];

  return pages.map((page) => ({
    url: `${BASE}${page.path}`,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
