import { APP_PORTAL_NAV_GROUPS } from "@/lib/app-portal/nav-config";
import { PLATFORM_ADMIN_NAV } from "@/lib/platform/nav-config";
import { PARTNERS_PORTAL_NAV_GROUPS } from "@/lib/partners-portal/nav-config";
import type { KompisNavigationActionDefinition, KompisNavigationSurface } from "./types";
import { isSafeKompisInternalHref } from "./unsafe";

function iconForHref(href: string): KompisNavigationActionDefinition["iconId"] {
  if (href.includes("billing") || href.includes("invoice") || href.includes("payment")) {
    return "nav.settings";
  }
  if (href.includes("team") || href.includes("role")) return "nav.team";
  if (href.includes("install") || href.includes("integration")) return "nav.installation";
  if (href.includes("knowledge") || href.includes("faq")) return "nav.knowledge";
  if (href.includes("customer")) return "nav.customers";
  if (href.includes("security")) return "nav.security";
  return "nav.help";
}

function surfacesForHref(href: string): KompisNavigationSurface[] {
  if (href.startsWith("/platform")) return ["platform", "support"];
  if (href.startsWith("/partners")) return ["growth_partner"];
  if (href.startsWith("/app/sales-partner") || href.includes("sales-partner")) {
    return ["merchant_sales_partner"];
  }
  if (href.startsWith("/app")) return ["app"];
  return [];
}

function audiencesForSurface(
  surfaces: readonly KompisNavigationSurface[],
): KompisNavigationActionDefinition["audiences"] {
  const out = new Set<KompisNavigationActionDefinition["audiences"][number]>();
  for (const surface of surfaces) {
    switch (surface) {
      case "platform":
        out.add("platform_admin");
        break;
      case "support":
        out.add("platform_support");
        break;
      case "app":
        out.add("app_customer");
        break;
      case "growth_partner":
        out.add("growth_partner");
        break;
      case "merchant_sales_partner":
        out.add("merchant_sales_partner");
        break;
      default:
        break;
    }
  }
  return [...out];
}

const EXTRA_ALIASES: Record<string, string[]> = {
  teamMembers: [
    "invite a colleague",
    "invite colleague",
    "invite team",
    "inviter kollega",
    "colleague",
    "team member",
  ],
  rolesPermissions: ["team roles", "roller", "role access"],
  accountInvoices: ["invoices", "faktura", "billing invoices", "where are invoices"],
  accountSubscription: ["subscription", "abonnement", "license"],
  connectIntegration: ["shopify", "connect shopify", "integrasjon", "connect integration"],
  companyProfile: [
    "logo",
    "branding",
    "company logo",
    "bedriftslogo",
    "upload logo",
    "upload company logo",
  ],
  accountPreferences: ["preferences", "innstillinger"],
  accountSecurity: ["security", "2fa"],
  customers: ["customer register", "kunder", "customer list"],
  productManagement: ["product center", "produkter"],
  installations: ["installations", "installasjoner"],
  knowledgeCenter: ["knowledge center", "kunnskapssenter"],
  operationsOverview: ["operations", "drift"],
};

/**
 * Stable APP destinations that remain valid even when portal nav groups change.
 * Keys are the public action contract — href updates happen here only.
 */
/** Public aipify.ai destinations — public_aipify audience only. */
const CORE_PUBLIC_ACTION_OVERLAY: KompisNavigationActionDefinition[] = [
  {
    actionKey: "public.salesPartner",
    href: "/sales-partner",
    labelKey: "marketing.publicPlatform.nav.salesPartner",
    iconId: "nav.help",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["sales partner", "seller program", "salgspartner", "capacity package"],
  },
  {
    actionKey: "public.salesPartnerPlans",
    href: "/sales-partner#plans",
    labelKey: "marketing.publicPlatform.salesPartner.plansTitle",
    iconId: "nav.help",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["packages", "capacity", "pricing", "pakker", "priser"],
  },
  {
    actionKey: "public.growthPartners",
    href: "/growth-partners",
    labelKey: "marketing.publicPlatform.nav.growthPartners",
    iconId: "nav.help",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["growth partners", "growth partner", "vekstpartner"],
  },
  {
    actionKey: "public.contactInterest",
    href: "/contact/support?intent=sales_partner_interest&module=sales_partner",
    labelKey: "marketing.publicPlatform.salesPartner.primaryCta",
    iconId: "nav.help",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["request access", "contact", "meld interesse", "buy", "purchase"],
  },
  {
    actionKey: "public.kompisWeb",
    href: "/kompis-web",
    labelKey: "marketing.publicPlatform.home.buddyWebName",
    iconId: "nav.help",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["kompis web", "buddy web", "website companion"],
  },
];

const CORE_APP_ACTION_OVERLAY: KompisNavigationActionDefinition[] = [
  {
    actionKey: "teamMembers",
    href: "/app/team",
    labelKey: "customerApp.portalStructure.pages.teamMembers.title",
    iconId: "nav.team",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.teamMembers,
  },
  {
    actionKey: "rolesPermissions",
    href: "/app/organization/team",
    labelKey: "customerApp.portalStructure.pages.rolesPermissions.title",
    iconId: "nav.team",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.rolesPermissions,
  },
  {
    actionKey: "invoices",
    href: "/app/account/invoices",
    labelKey: "customerApp.portalStructure.nav.accountInvoices",
    iconId: "nav.settings",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.accountInvoices,
  },
  {
    actionKey: "subscription",
    href: "/app/account/subscription",
    labelKey: "customerApp.portalStructure.nav.accountSubscription",
    iconId: "nav.settings",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.accountSubscription,
  },
  {
    actionKey: "connectIntegration",
    href: "/app/integrations/available-apps",
    labelKey: "customerApp.companionPlatformKnowledge.routes.connectIntegration.description",
    iconId: "nav.installation",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.connectIntegration,
  },
  {
    actionKey: "companyProfile",
    href: "/app/settings/company-profile",
    labelKey: "customerApp.portalStructure.nav.companyProfile",
    iconId: "nav.organizations",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.companyProfile,
  },
  {
    actionKey: "preferences",
    href: "/app/account/preferences",
    labelKey: "customerApp.portalStructure.nav.preferences",
    iconId: "nav.settings",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: EXTRA_ALIASES.accountPreferences,
  },
];

function buildFromAppRoutes(): KompisNavigationActionDefinition[] {
  const out: KompisNavigationActionDefinition[] = [];
  for (const group of APP_PORTAL_NAV_GROUPS) {
    for (const item of group.items) {
      if (!isSafeKompisInternalHref(item.href)) continue;
      const surfaces = surfacesForHref(item.href);
      out.push({
        actionKey: item.id,
        href: item.href,
        labelKey: item.labelKey,
        iconId: iconForHref(item.href),
        surfaces,
        audiences: audiencesForSurface(surfaces),
        entitlementKey: item.featureKey,
        aliases: EXTRA_ALIASES[item.id],
      });
    }
  }
  return out;
}

function buildFromPlatformNav(): KompisNavigationActionDefinition[] {
  return PLATFORM_ADMIN_NAV.filter((item) => isSafeKompisInternalHref(item.href)).map((item) => {
    const actionKey = `platform.${item.id}`;
    const surfaces: KompisNavigationSurface[] = ["platform", "support"];
    return {
      actionKey,
      href: item.href,
      labelKey: item.labelKey,
      iconId: iconForHref(item.href),
      surfaces,
      audiences: audiencesForSurface(surfaces),
      aliases: EXTRA_ALIASES[item.id],
    };
  });
}

function buildFromPartnersNav(): KompisNavigationActionDefinition[] {
  const out: KompisNavigationActionDefinition[] = [];
  for (const group of PARTNERS_PORTAL_NAV_GROUPS) {
    for (const item of group.items) {
      if (!isSafeKompisInternalHref(item.href)) continue;
      const surfaces: KompisNavigationSurface[] = item.href.includes("settlement")
        ? ["growth_partner", "merchant_sales_partner"]
        : ["growth_partner"];
      out.push({
        actionKey: `partners.${item.id}`,
        href: item.href,
        labelKey: item.labelKey,
        iconId: iconForHref(item.href),
        surfaces,
        audiences: audiencesForSurface(surfaces),
        aliases:
          item.id === "settlementPortal" || item.id.toLowerCase().includes("commission")
            ? ["commission", "provisjon", "my commission", "settlement"]
            : undefined,
      });
    }
  }
  return out;
}

let cached: KompisNavigationActionDefinition[] | null = null;

export function listKompisNavigationActions(): readonly KompisNavigationActionDefinition[] {
  if (cached) return cached;
  const byKey = new Map<string, KompisNavigationActionDefinition>();
  // Overlay first so stable action keys win over transient portal nav ids.
  for (const entry of [
    ...CORE_PUBLIC_ACTION_OVERLAY,
    ...CORE_APP_ACTION_OVERLAY,
    ...buildFromAppRoutes(),
    ...buildFromPlatformNav(),
    ...buildFromPartnersNav(),
  ]) {
    if (!byKey.has(entry.actionKey)) byKey.set(entry.actionKey, entry);
  }
  cached = [...byKey.values()];
  return cached;
}

export function getKompisNavigationAction(
  actionKey: string,
): KompisNavigationActionDefinition | undefined {
  const key = actionKey.trim();
  if (!key) return undefined;
  return listKompisNavigationActions().find((entry) => entry.actionKey === key);
}

export function listKompisNavigationActionsForSurface(
  surface: KompisNavigationSurface,
): KompisNavigationActionDefinition[] {
  return listKompisNavigationActions().filter((entry) => entry.surfaces.includes(surface));
}
