import { APP_PORTAL_NAV_GROUPS } from "@/lib/app-portal/nav-config";
import { PLATFORM_ADMIN_NAV } from "@/lib/platform/nav-config";
import { PARTNERS_PORTAL_NAV_GROUPS } from "@/lib/partners-portal/nav-config";
import type { KompisNavigationActionDefinition, KompisNavigationSurface } from "./types";
import { isSafeKompisInternalHref } from "./unsafe";

function iconForHref(href: string): KompisNavigationActionDefinition["iconId"] {
  const path = href.toLowerCase();
  if (path.includes("commission")) return "sales.commission";
  if (path.includes("settlement") || path.includes("attribution")) return "sales.settlement";
  if (path.includes("invoice")) return "sales.invoice";
  if (path.includes("billing") || path.includes("payment") || path.includes("finance")) {
    return "sales.finance";
  }
  if (
    path.includes("subscription") ||
    path.includes("agreement") ||
    path.includes("license") ||
    path.includes("/pricing")
  ) {
    return "sales.contract";
  }
  if (path.includes("team") || path.includes("role") || path.includes("employee")) {
    return "nav.team";
  }
  if (path.includes("install") || path.includes("integration") || path.includes("connection")) {
    return "nav.installation";
  }
  if (path.includes("knowledge") || path.includes("faq") || path.includes("document")) {
    return "nav.knowledge";
  }
  if (path.includes("customer")) return "nav.customers";
  if (path.includes("security")) return "nav.security";
  if (path.includes("language") || path.includes("translation")) return "nav.language";
  if (path.includes("kompis-web") || path.includes("/web/") || path === "/") return "nav.website";
  if (path.includes("kompis-bedrift")) return "nav.organizations";
  if (path.includes("sales-partner") || path.includes("growth-partner") || path.includes("seller")) {
    return "nav.sellers";
  }
  if (path.includes("/partners")) return "nav.sellers";
  if (path.includes("calendar") || path.includes("meeting")) return "nav.calendar";
  if (
    path.includes("dashboard") ||
    path.includes("overview") ||
    path.includes("home") ||
    path === "/start"
  ) {
    return "nav.dashboard";
  }
  if (path.includes("setting")) return "nav.settings";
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
      case "public":
        out.add("public_aipify");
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
  subscriptions: [
    "customer agreements",
    "kundeavtaler",
    "agreements",
    "abonnement",
    "where do i open customer agreements",
  ],
  licenses: [
    "license registry",
    "lisensregister",
    "customer licenses",
    "kundelisenser",
    "where do i open licenses",
  ],
  sellersCommissionRates: [
    "commission rates",
    "provisjon",
    "provisjonssats",
    "provisjonssatser",
    "legger inn provisjon",
    "legge inn provisjon",
    "where do i set commission",
    "set commission",
    "commission rate",
    "provision",
    "provisionsatser",
    "provisionsats",
    "gdzie ustawiam prowizję",
    "де встановити комісію",
  ],
  commissions: [
    "seller commissions",
    "selgerprovisjon",
    "provisjonsutbetal",
    "commission payout",
    "pending commission",
  ],
  operationsOverview: ["operations", "drift"],
};

/**
 * Public marketing destinations for aipify.ai Kompis (exact allowlisted hrefs).
 * Canonical Aipify own-seller apply = /growth-partners — never merchant recruit routes.
 */
const CORE_PUBLIC_ACTION_OVERLAY: KompisNavigationActionDefinition[] = [
  {
    actionKey: "public.aipifySeller",
    href: "/growth-partners#apply",
    labelKey: "platform.platformKompis.assistant.actionPublicAipifySeller",
    iconId: "nav.sellers",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: [
      "aipify seller",
      "become a seller",
      "bli selger",
      "seller apply",
      "growth partners",
      "selgerprogram",
    ],
  },
  {
    actionKey: "public.start",
    href: "/start",
    labelKey: "platform.platformKompis.assistant.actionPublicStart",
    iconId: "nav.dashboard",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["start", "register", "sign up", "gratis", "free plan", "registrer"],
  },
  {
    actionKey: "public.kompisWeb",
    href: "/",
    labelKey: "platform.platformKompis.assistant.actionPublicKompisWeb",
    iconId: "nav.website",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["kompis web", "buddy web", "website kompis", "pricing", "pris"],
  },
  {
    actionKey: "public.salesPartner",
    href: "/sales-partner",
    labelKey: "platform.platformKompis.assistant.actionPublicSalesPartner",
    iconId: "nav.sellers",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["sales partner", "salgspartner", "bygg ditt salgsteam", "build your sales team"],
  },
  {
    actionKey: "public.contact",
    href: "/contact/support",
    labelKey: "platform.platformKompis.assistant.actionPublicContact",
    iconId: "comm.support",
    surfaces: ["public"],
    audiences: ["public_aipify"],
    aliases: ["contact", "kontakt", "support", "kontaktskjema", "contact form"],
  },
];

/**
 * Stable APP destinations that remain valid even when portal nav groups change.
 * Keys are the public action contract — href updates happen here only.
 */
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
    actionKey: "appExplore",
    href: "/app/explore",
    labelKey: "platform.platformKompis.assistant.actionAppExplore",
    iconId: "sales.commerce",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: [
      "bestille",
      "moduler",
      "modules",
      "produkter",
      "products",
      "product store",
      "explore",
      "katalog",
    ],
  },
  {
    actionKey: "salesPartnerProduct",
    href: "/app/store/sales-partner",
    labelKey: "platform.platformKompis.assistant.actionSalesPartnerProduct",
    iconId: "sales.commerce",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: ["sales partner", "selgerprogram for bedrift", "merchant sales partner"],
  },
  {
    actionKey: "academyEngine",
    href: "/app/academy",
    labelKey: "customerApp.nav.academyEngine",
    iconId: "nav.help",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: ["academy", "aipify academy", "opplæring", "training"],
  },
  {
    actionKey: "license",
    href: "/app/license",
    labelKey: "customerApp.nav.license",
    iconId: "sales.contract",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: ["license", "lisens", "license center", "lisenssenter"],
  },
  {
    actionKey: "aipifySellerApply",
    href: "/growth-partners#apply",
    labelKey: "platform.platformKompis.assistant.actionPublicAipifySeller",
    iconId: "nav.sellers",
    surfaces: ["app"],
    audiences: ["app_customer"],
    aliases: [
      "selge aipify",
      "sell aipify",
      "bli selger",
      "become a seller",
      "aipify seller",
      "selgerprogram",
    ],
  },
  {
    actionKey: "sellerProfile",
    href: "/app/profile",
    labelKey: "platform.platformKompis.assistant.actionSellerProfile",
    iconId: "nav.profile",
    surfaces: ["app", "growth_partner", "merchant_sales_partner"],
    audiences: ["app_customer", "growth_partner", "merchant_sales_partner"],
    aliases: [
      "endre adresse",
      "change address",
      "min profil",
      "my profile",
      "adresse",
      "address",
      "payout",
      "utbetaling",
    ],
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
