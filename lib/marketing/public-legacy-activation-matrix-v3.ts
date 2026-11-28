/**
 * Exact legacy URL activation matrix V3 — prepared only.
 * No Production redirects applied until owner YES.
 */

export type LegacyDisposition =
  | { action: "keep"; reason: string }
  | { action: "already_301"; destination: string; reason: string }
  | { action: "propose_301"; destination: string; reason: string }
  | { action: "propose_404"; reason: string }
  | { action: "propose_410"; reason: string }
  | { action: "keep_noindex"; reason: string };

export type LegacyMatrixRow = {
  source: string;
  disposition: LegacyDisposition;
  localeNote: string;
};

/** Cookie/UI locale sites — do not invent `/no/...` path 301s. */
export const LEGACY_LOCALE_POLICY =
  "Single URL + cookie/UI locale (en/no/sv/da/pl/uk/es). No locale-prefixed redirect rows." as const;

export const PUBLIC_LEGACY_ACTIVATION_MATRIX_V3: readonly LegacyMatrixRow[] = [
  // Already LIVE permanent redirects (public-redirects.ts)
  {
    source: "/become-a-partner",
    disposition: {
      action: "already_301",
      destination: "/growth-partners",
      reason: "Partner apply funnel",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/sell-aipify",
    disposition: {
      action: "already_301",
      destination: "/growth-partners",
      reason: "Partner apply funnel",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/start-selling",
    disposition: {
      action: "already_301",
      destination: "/growth-partners",
      reason: "Partner apply funnel",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/contact",
    disposition: {
      action: "already_301",
      destination: "/contact/support",
      reason: "Public intake",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/kompis-web",
    disposition: { action: "already_301", destination: "/", reason: "Single sales home" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/book-demo",
    disposition: { action: "already_301", destination: "/", reason: "Not self-serve funnel" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/solutions",
    disposition: {
      action: "already_301",
      destination: "/customer-stories",
      reason: "Legacy hub",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/resources",
    disposition: { action: "already_301", destination: "/knowledge", reason: "Legacy hub" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/business-packs",
    disposition: {
      action: "already_301",
      destination: "/pricing#business-packs",
      reason: "Anchor preserve",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },

  // Keep active
  {
    source: "/",
    disposition: { action: "keep", reason: "Indexable sales home" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/start",
    disposition: { action: "keep", reason: "Workspace establish" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/privacy",
    disposition: { action: "keep", reason: "Legal" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/terms",
    disposition: { action: "keep", reason: "Legal" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/contact/support",
    disposition: { action: "keep", reason: "Public support intake" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/growth-partners",
    disposition: { action: "keep", reason: "Growth Partners apply" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/certified-sales-partner",
    disposition: { action: "keep", reason: "CSP surface" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/login",
    disposition: { action: "keep", reason: "Auth entry (robots disallow)" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/s/[code]",
    disposition: { action: "keep", reason: "Partner attribution" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/p/*",
    disposition: { action: "keep", reason: "CSP attribution" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/partners/academy/verify/[certificateId]",
    disposition: { action: "keep", reason: "Certificate verify" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/growth-partner-terms",
    disposition: { action: "keep", reason: "Legal until replacement YES" },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/partners/*",
    disposition: { action: "keep", reason: "Authenticated portal — out of marketing decommission" },
    localeNote: LEGACY_LOCALE_POLICY,
  },

  // Propose 301 (not applied) — targeted replacements, not blanket home
  {
    source: "/product",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "Product hubs fold into sales section",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/modules",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "Modules → sales product section",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/companion",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "Companion → sales product section",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/how-aipify-works",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "How-it-works → sales product section",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/why-aipify",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "Why → sales product section",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/pricing",
    disposition: {
      action: "propose_301",
      destination: "/#pricing",
      reason: "Pricing on sales home",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/enterprise",
    disposition: {
      action: "propose_301",
      destination: "/#pricing",
      reason: "Enterprise pricing on sales home",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/security",
    disposition: {
      action: "propose_301",
      destination: "/#product",
      reason: "No dedicated public security hub",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/install",
    disposition: {
      action: "propose_301",
      destination: "/start",
      reason: "Install intent → establish workspace",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/get-started",
    disposition: {
      action: "propose_301",
      destination: "/start",
      reason: "Alias of establish workspace",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/early-access",
    disposition: {
      action: "propose_301",
      destination: "/start",
      reason: "Early access → start",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/pilot",
    disposition: {
      action: "propose_301",
      destination: "/contact/support",
      reason: "Pilot inquiries → support intake",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },

  // Keep noindex until content decision (not blanket-to-home)
  {
    source: "/knowledge",
    disposition: {
      action: "keep_noindex",
      reason: "KC future undecided — crawlable noindex until YES",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/knowledge/articles/[slug]",
    disposition: {
      action: "keep_noindex",
      reason: "KC articles — crawlable noindex until YES",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/customer-stories",
    disposition: {
      action: "keep_noindex",
      reason: "Still target of /solutions 301 — keep until content YES",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },

  // Propose 410 for obsolete corporate shells without replacement
  {
    source: "/company",
    disposition: {
      action: "propose_410",
      reason: "Obsolete corporate shell — no dedicated replacement",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/careers",
    disposition: {
      action: "propose_410",
      reason: "Obsolete careers shell — no open roles surface",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/media",
    disposition: {
      action: "propose_410",
      reason: "Obsolete media shell",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
  {
    source: "/investors",
    disposition: {
      action: "propose_410",
      reason: "Obsolete investors shell",
    },
    localeNote: LEGACY_LOCALE_POLICY,
  },
];

export function listProposedLegacyRedirects(): LegacyMatrixRow[] {
  return PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.filter(
    (row) => row.disposition.action === "propose_301",
  );
}

export function listProposedLegacyGone(): LegacyMatrixRow[] {
  return PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.filter(
    (row) =>
      row.disposition.action === "propose_410" || row.disposition.action === "propose_404",
  );
}
