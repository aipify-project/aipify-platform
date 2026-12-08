/**
 * Adapter method support — explicit unsupported, never silent success.
 */

import type { CicAdapterContract, CicProviderId } from "../types";
import type { CicImportCandidate } from "../import-model";
import type { CicCanonicalEventType } from "../event-inbox";
import type { CicLiveCredentials } from "../vault-live-credentials";

export type CicAdapterMethodSupport = CicAdapterContract[
  | "authorize"
  | "revoke"
  | "health"
  | "listProducts"
  | "syncProduct"
  | "verifyEvent"
  | "normalizeEvent"
  | "fetchAuthoritativePayment"
  | "listOrders"];

export type CicListProductsPage = {
  items: CicImportCandidate[];
  cursor: string | null;
  /** MOCK | LIVE — never present MOCK as sandbox PASS. */
  evidence: "mock" | "live";
};

export type CicNormalizedEvent = {
  canonicalType: CicCanonicalEventType;
  providerEventId: string;
  externalOrderId: string | null;
  externalPaymentId: string | null;
  economicOrderId: string | null;
  currency: string | null;
  netEligibleMinor: number | null;
  paidCaptured: boolean;
  occurredAt: string;
};

export type CicCommerceAdapter = {
  providerId: CicProviderId;
  contract: CicAdapterContract;
  /** Declared scopes shown in wizard before authorize. */
  requestedScopes: readonly string[];
  listProducts(opts: {
    cursor: string | null;
    mode: "mock" | "live";
    /** Required for mode=live — vault-bound credentials only. */
    credentials?: CicLiveCredentials;
  }): Promise<CicListProductsPage>;
  verifyEvent(opts: {
    rawBody: string;
    signatureHeader: string;
    secret: string;
  }): boolean;
  normalizeEvent(opts: {
    rawBody: string;
  }): CicNormalizedEvent | { error: "invalid_payload" };
  health(opts: {
    mode: "mock" | "live";
    credentials?: CicLiveCredentials;
  }): Promise<{
    ok: boolean;
    evidence: "mock" | "live";
    detail: string;
  }>;
};
