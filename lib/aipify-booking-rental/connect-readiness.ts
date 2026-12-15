/**
 * Connect readiness — declared vs verified capabilities (Booking / Rental / Calendar).
 * Never claims live provider sync without evidence.
 */

import { CONNECT_CHANNEL_MATRIX, type ConnectChannel } from "./connect-channel-matrix";
import type { AipifyBookableProductKey } from "./types";

export type CapabilityEvidenceState = "declared" | "code_ready" | "config_ready" | "verified_runtime";

export type ConnectProviderKey =
  | "shopify"
  | "woocommerce"
  | "wordpress_install"
  | "booking_direct"
  | "booking_connect"
  | "channel_manager"
  | "universal_api"
  | "wix"
  | "bigcommerce"
  | "squarespace"
  | "adobe_commerce";

export type ConnectProviderReadiness = {
  provider: ConnectProviderKey;
  products: Array<AipifyBookableProductKey | "calendar">;
  state: CapabilityEvidenceState;
  liveActivationAuthorized: false;
  notes: string;
};

/** Fail-closed inventory — only Booking Direct is code_ready in this V4 delivery. */
export const CONNECT_PROVIDER_READINESS: readonly ConnectProviderReadiness[] = [
  {
    provider: "booking_direct",
    products: ["aipify_booking", "aipify_rental", "calendar"],
    state: "code_ready",
    liveActivationAuthorized: false,
    notes: "Native Direct engine + APP/Page Studio/Kompis contracts; not customer-activated.",
  },
  {
    provider: "shopify",
    products: ["aipify_booking", "aipify_rental"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Reuse CIC vault/adapters; live authorize/test/sync requires separate YES + evidence.",
  },
  {
    provider: "woocommerce",
    products: ["aipify_booking", "aipify_rental"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Reuse CIC vault/adapters; live authorize/test/sync requires separate YES + evidence.",
  },
  {
    provider: "wordpress_install",
    products: ["aipify_booking", "aipify_rental"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Existing Install Engine path; not re-implemented here.",
  },
  {
    provider: "booking_connect",
    products: ["aipify_booking"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "External booking engines — verified provider capabilities only when evidence exists.",
  },
  {
    provider: "channel_manager",
    products: ["aipify_booking", "aipify_rental"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Import/export conflict handling prepared in contracts; no invented real-time sync.",
  },
  {
    provider: "universal_api",
    products: ["aipify_booking", "aipify_rental", "calendar"],
    state: "code_ready",
    liveActivationAuthorized: false,
    notes: "Partner API channel matrix grants are code-level; runtime requires entitlement + auth.",
  },
  {
    provider: "wix",
    products: ["aipify_booking", "aipify_rental"],
    state: "code_ready",
    liveActivationAuthorized: false,
    notes:
      "Case 3000519850 clarified — Wix Checkout for Wix-acquired paid features; Stripe for unrelated/direct; live credentials/webhooks/marketplace YES-gated.",
  },
  {
    provider: "bigcommerce",
    products: ["aipify_booking"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Live adapter blocked until verified prerequisites and approved scope.",
  },
  {
    provider: "squarespace",
    products: ["aipify_booking"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Live adapter blocked until verified prerequisites and approved scope.",
  },
  {
    provider: "adobe_commerce",
    products: ["aipify_booking"],
    state: "declared",
    liveActivationAuthorized: false,
    notes: "Live adapter blocked until verified prerequisites and approved scope.",
  },
] as const;

export function connectChannelsForProduct(
  productKey: AipifyBookableProductKey | "calendar",
): readonly ConnectChannel[] {
  return [
    ...new Set(
      CONNECT_CHANNEL_MATRIX.filter((r) => r.productKey === productKey).map((r) => r.channel),
    ),
  ];
}

export function assertNoFalseLiveClaim(state: CapabilityEvidenceState): boolean {
  return state === "verified_runtime";
}
