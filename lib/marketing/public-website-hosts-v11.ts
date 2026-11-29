/**
 * Public website host architecture V11 — read-only release-target map.
 *
 * Apex public marketing and APP may be intentionally split across Vercel projects
 * that both deploy from aipify-project/aipify-platform `main`. Do not move domains
 * or change DNS without a separate exact YES.
 */

export const PUBLIC_WEBSITE_HOSTS_V11_ID =
  "AIPIFY_PUBLIC_WEBSITE_GLOBAL_COMMERCIAL_READINESS_MASTER_V11" as const;

export type PublicWebsiteHostRoleV11 =
  | "public_marketing"
  | "customer_app"
  | "super_admin";

export type PublicWebsiteHostRecordV11 = {
  host: string;
  role: PublicWebsiteHostRoleV11;
  vercelProject: "aipify-platform" | "aipify-platform-iz5z";
  vercelProjectId: string;
  canonicalBase: string;
  notes: string;
};

/** Authoritative host → project map observed 2026-11-29 (Vercel domain inspect). */
export const PUBLIC_WEBSITE_HOSTS_V11: readonly PublicWebsiteHostRecordV11[] = [
  {
    host: "aipify.ai",
    role: "public_marketing",
    vercelProject: "aipify-platform-iz5z",
    vercelProjectId: "prj_rekqU1SLEr3v2ifYuUkQ5d4fKR7j",
    canonicalBase: "https://aipify.ai",
    notes: "Apex public sales/legal/support. Same GitHub main as APP project.",
  },
  {
    host: "www.aipify.ai",
    role: "public_marketing",
    vercelProject: "aipify-platform-iz5z",
    vercelProjectId: "prj_rekqU1SLEr3v2ifYuUkQ5d4fKR7j",
    canonicalBase: "https://aipify.ai",
    notes: "Serves public content; pages canonicalize to apex. No www→apex 301 without YES.",
  },
  {
    host: "app.aipify.ai",
    role: "customer_app",
    vercelProject: "aipify-platform",
    vercelProjectId: "prj_tPgcqwgUAAkGvBy802arVXVYf1fv",
    canonicalBase: "https://app.aipify.ai",
    notes: "Customer APP + shared sales chrome when hit directly. /app auth entry.",
  },
  {
    host: "super.aipify.ai",
    role: "super_admin",
    vercelProject: "aipify-platform-iz5z",
    vercelProjectId: "prj_rekqU1SLEr3v2ifYuUkQ5d4fKR7j",
    canonicalBase: "https://super.aipify.ai",
    notes: "Super Admin surface — not a public marketing index target.",
  },
] as const;

export const PUBLIC_MARKETING_RELEASE_TARGET_V11 = {
  vercelProject: "aipify-platform-iz5z" as const,
  hosts: ["aipify.ai", "www.aipify.ai"] as const,
  github: {
    org: "aipify-project",
    repo: "aipify-platform",
    branch: "main",
  },
};

export const CUSTOMER_APP_RELEASE_TARGET_V11 = {
  vercelProject: "aipify-platform" as const,
  hosts: ["app.aipify.ai"] as const,
  github: {
    org: "aipify-project",
    repo: "aipify-platform",
    branch: "main",
  },
};

/** Observed: apex `/app` 307 → app.aipify.ai/app (intentional APP handoff). */
export const PUBLIC_TO_APP_HANDOFF_V11 = {
  fromPath: "/app",
  fromHost: "aipify.ai",
  toHost: "app.aipify.ai",
  statusObserved: 307,
} as const;

export function hostRecordV11(host: string): PublicWebsiteHostRecordV11 | undefined {
  const normalized = host.trim().toLowerCase();
  return PUBLIC_WEBSITE_HOSTS_V11.find((h) => h.host === normalized);
}

export function releaseTargetForPublicMarketingChange(): typeof PUBLIC_MARKETING_RELEASE_TARGET_V11 {
  return PUBLIC_MARKETING_RELEASE_TARGET_V11;
}
