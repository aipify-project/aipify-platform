import type { AipifyIconId } from "@/lib/design/icons";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";

/** Surfaces that may resolve navigation actions. */
export type KompisNavigationSurface =
  | "app"
  | "platform"
  | "support"
  | "growth_partner"
  | "merchant_sales_partner"
  | "public";

export type KompisNavigationAvailability =
  | "available"
  | "unavailable"
  | "forbidden"
  | "unknown";

/**
 * Stable action key → destination contract.
 * Route/href changes live here — knowledge rows store only action keys.
 */
export type KompisNavigationActionDefinition = {
  actionKey: string;
  /** Canonical in-product path. Must be an allowlisted internal path. */
  href: string;
  labelKey: string;
  descriptionKey?: string;
  iconId: AipifyIconId;
  surfaces: readonly KompisNavigationSurface[];
  audiences: readonly PlatformKompisAudience[];
  /** Optional feature / entitlement gate key when applicable. */
  entitlementKey?: string;
  /** Optional tab/query fragment allowed for this destination. */
  allowedQuery?: string;
  aliases?: readonly string[];
};

export type KompisResolvedNavigationAction = {
  actionKey: string;
  href: string;
  label: string;
  description?: string;
  iconId: AipifyIconId;
  availability: KompisNavigationAvailability;
  surface: KompisNavigationSurface;
};

export type KompisNavigationResolveInput = {
  actionKeys?: readonly string[];
  query?: string;
  surface: KompisNavigationSurface;
  audiences: readonly PlatformKompisAudience[];
  /** Localized label resolver — never expose raw keys to customers when missing. */
  t: (key: string) => string;
  /** Max actions to return after permission filtering. */
  limit?: number;
};

export type KompisNavigationResolveResult = {
  actions: KompisResolvedNavigationAction[];
  rejectedKeys: string[];
  status: KompisNavigationAvailability;
};
