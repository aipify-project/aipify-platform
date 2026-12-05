/**
 * Canonical product / order / payment identities (Phase B).
 * Minor units only — no float money.
 */

import type { CicProviderId } from "./types";

export type CicCanonicalProduct = {
  canonicalProductId: string;
  connectionId: string;
  providerId: CicProviderId;
  externalProductId: string;
  externalVariantId: string | null;
  title: string;
  description: string | null;
  imageUrl: string | null;
  sku: string | null;
  currency: string;
  priceMinor: number;
  status: "active" | "draft" | "archived" | "deleted";
  sourceVersion: string;
  salesEligible: boolean;
  localOverrides: Record<string, unknown>;
};

export type CicPaymentStatus =
  | "authorized"
  | "pending"
  | "captured"
  | "settled"
  | "failed"
  | "refunded"
  | "partially_refunded"
  | "disputed";

export type CicCanonicalSale = {
  canonicalSaleId: string;
  connectionId: string;
  providerId: CicProviderId;
  externalOrderId: string;
  externalPaymentId: string | null;
  currency: string;
  grossMinor: number;
  netEligibleMinor: number;
  taxMinor: number;
  discountMinor: number;
  shippingMinor: number;
  paymentStatus: CicPaymentStatus;
  verifiedAt: string | null;
  attributionToken: string | null;
};

export function buildCanonicalProductId(
  connectionId: string,
  externalProductId: string,
  externalVariantId: string | null,
): string {
  const v = externalVariantId?.trim() || "default";
  return `${connectionId}::${externalProductId}::${v}`;
}

export function buildCanonicalSaleId(
  connectionId: string,
  externalOrderId: string,
): string {
  return `${connectionId}::order::${externalOrderId}`;
}
