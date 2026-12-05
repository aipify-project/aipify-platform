/**
 * Global Language / Translation / Market / SEO Center — shared Core types.
 * Feature owner: PLATFORM ADMIN (Agent 3 communication & language).
 * Does not replace lib/i18n/config.ts or customer-active-locale-registry.ts.
 */

export const LANGUAGE_LIFECYCLE_STATUSES = [
  "draft",
  "translation_in_progress",
  "ready_for_review",
  "published",
  "disabled",
  "archived",
] as const;

export type LanguageLifecycleStatus = (typeof LANGUAGE_LIFECYCLE_STATUSES)[number];

/** Shared with Agent 5 knowledge / FAQ localization rows. */
export const TRANSLATION_UNIT_STATUSES = [
  "missing",
  "stale",
  "draft",
  "in_review",
  "approved",
  "published",
  "locked",
  "archived",
] as const;

export type TranslationUnitStatus = (typeof TRANSLATION_UNIT_STATUSES)[number];

export const TEXT_DIRECTIONS = ["ltr", "rtl"] as const;
export type TextDirection = (typeof TEXT_DIRECTIONS)[number];

export const COMPANION_PRODUCT_NAMES = ["Kompis", "Buddy"] as const;
export type CompanionProductName = (typeof COMPANION_PRODUCT_NAMES)[number];

/** Orthogonal language dimensions — never conflate in resolvers. */
export type LanguageDimension =
  | "ui_locale"
  | "content_language"
  | "recipient_language"
  | "market";

export type LocaleRegistryRow = {
  /** Stable Aipify locale id (usually ISO 639-1 short code). */
  id: string;
  bcp47: string;
  /** Title-case display name for UI chrome. */
  displayName: string;
  /** Uppercase native name when the script supports case; otherwise original. */
  nativeName: string;
  nativeNameUppercase: string;
  direction: TextDirection;
  fallbackLocaleId: string;
  status: LanguageLifecycleStatus;
  /** Selectable in APP / Companion / Support UI. */
  customerActive: boolean;
  /** Selectable on public marketing footer. */
  publicEnabled: boolean;
  companionProductName: CompanionProductName;
  flagSrc: string | null;
  flagEmoji: string | null;
  /** Bootstrap registry vs metadata-supplied future locale. */
  source: "bootstrap" | "metadata";
  sortOrder: number;
};

export type MarketRegistryRow = {
  /** Stable market id (e.g. no, dk, se, ua). URL slug is not the language id. */
  id: string;
  /** ISO 3166-1 alpha-2 when relevant; null for language-neutral / globe markets. */
  countryCode: string | null;
  /** Primary locale reference from the language registry. */
  primaryLocaleId: string;
  /** Public URL path prefix without leading slash (e.g. "no", "dk"). */
  urlPrefix: string;
  /** Whether this prefix is the currently indexed canonical (vs proposed migration). */
  canonicalIndexed: boolean;
  /** Proposed alternate prefix requiring owner YES before Production cutover. */
  proposedUrlPrefix: string | null;
  regionLabel: string;
  timezone: string;
  currencyCode: string;
  publishStatus: LanguageLifecycleStatus;
  /** Flag asset for this market — never infer 1:1 from language alone. */
  flagSrc: string | null;
  flagEmoji: string | null;
  sortOrder: number;
};

export type SourceContentFingerprint = {
  namespace: string;
  key: string;
  sourceLocaleId: string;
  /** Opaque content version string from the authoritative store. */
  sourceVersion: string;
  /** SHA-256 hex of normalized source text (or structured payload). */
  sourceHash: string;
};

export type TranslationUnitRecord = {
  objectFamilyId: string;
  localeId: string;
  status: TranslationUnitStatus;
  source: SourceContentFingerprint;
  translatedVersion: string | null;
  translatedHash: string | null;
  locked: boolean;
  updatedAt: string | null;
};

export type TranslationAdapterMode = "mock" | "provider_gated";

export type TranslationJobEstimate = {
  mode: TranslationAdapterMode;
  unitCount: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostMinor: number;
  currency: "USD";
  priceVersion: string;
  paidCallsAllowed: false;
};

export type TranslationJobResult = {
  mode: TranslationAdapterMode;
  status: "dry_run" | "mock_completed" | "blocked_paid_provider";
  unitsProcessed: number;
  unitsSkippedLocked: number;
  actualCostMinor: number;
  currency: "USD";
  outputs: Array<{
    objectFamilyId: string;
    localeId: string;
    status: TranslationUnitStatus;
    text: string | null;
  }>;
};
