/**
 * Phase C — shared APP surfaces, APP-host href mapping, and client perf contracts.
 * No SQL, no commercial activation, no Agent 3 Support/Redis edits.
 */

import { SALES_PARTNER_APP_MODULE_BASE } from "@/lib/sales-partner-app-migration/phase-a-contract";
import { SALES_PARTNER_THIN_HOSTS } from "@/lib/sales-partner-app-migration/phase-b-hosts";

export const SALES_PARTNER_APP_MIGRATION_PHASE_C = "C" as const;

/** Client abort budget for CSP portal / messages first paint (ms). */
export const CSP_PORTAL_CLIENT_FETCH_TIMEOUT_MS = 20_000;
export const CSP_MESSAGES_CLIENT_FETCH_TIMEOUT_MS = 15_000;
export const CSP_TOPBAR_UNREAD_TIMEOUT_MS = 12_000;

/**
 * Partners → APP host map for authenticated thin hosts.
 * Public verify / /p/* / /s/* stay outside this map.
 */
export const SALES_PARTNER_PARTNERS_TO_APP_HREF: Readonly<Record<string, string>> = {
  "/partners": SALES_PARTNER_APP_MODULE_BASE,
  "/partners/marketing/product-catalog": `${SALES_PARTNER_APP_MODULE_BASE}/products`,
  "/partners/referrals/links": `${SALES_PARTNER_APP_MODULE_BASE}/links`,
  /** Legacy mis-path — keep mapped so old bookmarks stay in APP. */
  "/partners/tools/links": `${SALES_PARTNER_APP_MODULE_BASE}/links`,
  "/partners/sales-page": `${SALES_PARTNER_APP_MODULE_BASE}/sales-page`,
  "/partners/customers/leads": `${SALES_PARTNER_APP_MODULE_BASE}/leads`,
  "/partners/customers/prospects": `${SALES_PARTNER_APP_MODULE_BASE}/customers`,
  "/partners/customers/pipeline": `${SALES_PARTNER_APP_MODULE_BASE}/pipeline`,
  "/partners/settlement": `${SALES_PARTNER_APP_MODULE_BASE}/commissions`,
  "/partners/academy": `${SALES_PARTNER_APP_MODULE_BASE}/academy`,
  "/partners/academy/training": `${SALES_PARTNER_APP_MODULE_BASE}/academy`,
  "/partners/academy/certifications": `${SALES_PARTNER_APP_MODULE_BASE}/certificates`,
  "/partners/marketing/assets": `${SALES_PARTNER_APP_MODULE_BASE}/tools`,
  "/partners/marketing/assets?section=library": `${SALES_PARTNER_APP_MODULE_BASE}/materials`,
  "/partners/marketing/email-templates": `${SALES_PARTNER_APP_MODULE_BASE}/email-templates`,
  "/partners/account/messages": `${SALES_PARTNER_APP_MODULE_BASE}/messages`,
  "/partners/account/notifications": "/app/notifications",
  "/partners/account/profile": "/app/profile",
  "/partners/account/settings": `${SALES_PARTNER_APP_MODULE_BASE}/help`,
  "/partners/account/help/getting-started": `${SALES_PARTNER_APP_MODULE_BASE}/help/getting-started`,
  "/partners/account/help/commission": `${SALES_PARTNER_APP_MODULE_BASE}/help/commission`,
  "/partners/account/help/contact": `${SALES_PARTNER_APP_MODULE_BASE}/help/contact`,
};

/** Shared APP surfaces — reuse when dual-role; CSP-specific data stays on module hosts. */
export const SALES_PARTNER_PHASE_C_SHARED_SURFACES = {
  notificationsApp: {
    href: "/app/notifications",
    parity: "shared_app_notifications_not_csp_inbox",
    interimHost: "/app/notifications",
  },
  profileApp: {
    href: "/app/profile",
    parity: "reuse_app_min_profil_csp_payout_on_canonical_profile",
    moduleHost: "/app/profile",
  },
  supportApp: {
    href: "/app/support",
    parity: "reuse_app_kundeservice_plus_csp_contact_when_gate_live",
    moduleContactHost: `${SALES_PARTNER_APP_MODULE_BASE}/help/contact`,
  },
  knowledgePublic: {
    href: "/knowledge/articles",
    note: "Public KC for partner feedback policy — avoids customer APP login bounce",
  },
  feedback: {
    channel: "voice_of_the_customer",
    /** Product feedback via VoC. Support tickets via CSP contact API or /app/support — Agent 3 owns gates. */
    supportTicketIntegration: "csp_contact_or_app_support_no_agent3_edits",
  },
} as const;

export function mapPartnersHrefToAppHost(href: string): string {
  const exact = SALES_PARTNER_PARTNERS_TO_APP_HREF[href];
  if (exact) return exact;
  const [path, query = ""] = href.split("?");
  const mappedPath = SALES_PARTNER_PARTNERS_TO_APP_HREF[path ?? ""];
  if (mappedPath) {
    return query ? `${mappedPath}?${query}` : mappedPath;
  }
  if (path === "/partners/marketing/assets") {
    const section = new URLSearchParams(query).get("section");
    if (section === "library") return `${SALES_PARTNER_APP_MODULE_BASE}/materials`;
    return `${SALES_PARTNER_APP_MODULE_BASE}/tools`;
  }
  return href;
}

/** Normalize APP or partners pathname for active-nav matching. */
export function normalizeSalesPartnerPathname(pathname: string): string {
  if (pathname === SALES_PARTNER_APP_MODULE_BASE || pathname.startsWith(`${SALES_PARTNER_APP_MODULE_BASE}/`)) {
    const suffix = pathname.slice(SALES_PARTNER_APP_MODULE_BASE.length) || "";
    const reverse = Object.entries(SALES_PARTNER_PARTNERS_TO_APP_HREF).find(
      ([, app]) => app === pathname || app === `${SALES_PARTNER_APP_MODULE_BASE}${suffix}`,
    );
    if (reverse) {
      const partnersPath = reverse[0].split("?")[0]!;
      return partnersPath;
    }
  }
  return pathname;
}

export function salesPartnerPathIsActive(
  partnersOrAppHref: string,
  pathname: string,
  section: string | null,
): boolean {
  const appHref = mapPartnersHrefToAppHost(partnersOrAppHref);
  const [partnersPath, partnersQuery = ""] = partnersOrAppHref.split("?");
  const wanted = new URLSearchParams(partnersQuery).get("section");

  if (partnersPath === "/partners") {
    return pathname === "/partners" || pathname === SALES_PARTNER_APP_MODULE_BASE;
  }

  const appPath = appHref.split("?")[0]!;
  const onApp = pathname === appPath || pathname.startsWith(`${appPath}/`);
  const onPartners =
    pathname === partnersPath || pathname.startsWith(`${partnersPath}/`);

  if (!onApp && !onPartners) return false;

  if (wanted) {
    if (appPath.endsWith("/materials")) return onApp || section === "library";
    return section === wanted;
  }
  if (partnersPath === "/partners/marketing/assets") {
    return onApp
      ? appPath.endsWith("/tools")
      : section !== "library";
  }
  return true;
}

export function phaseCThinHostsIncludeShared(): boolean {
  const caps = new Set(SALES_PARTNER_THIN_HOSTS.map((h) => h.capability));
  // Messages + profile/help remain thin hosts; Varsler reuses shared /app/notifications.
  return caps.has("messages") && caps.has("profile") && caps.has("help");
}
