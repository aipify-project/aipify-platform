/**
 * Kompis / Companion tool surface for Booking + Rental.
 * Guidance + prepare only — never auto-execute sensitive transitions.
 */

import type { AipifyBookableProductKey, CapacityTier, ProductEntitlementState } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";
import { capacityUsageTone, countActiveObjects } from "./capacity";
import type { BookableObject } from "./types";
import type { BookableProductPermission } from "./permissions";

export type KompisBookableToolId =
  | "booking.summarize_capacity"
  | "booking.suggest_open_slots"
  | "booking.prepare_hold"
  | "booking.explain_policy"
  | "rental.summarize_capacity"
  | "rental.prepare_reservation"
  | "rental.explain_handover"
  | "rental.flag_return_due"
  | "cross_product.explain_collision";

export type KompisToolDefinition = {
  id: KompisBookableToolId;
  productKey: AipifyBookableProductKey | "cross_product";
  requiredPermission: BookableProductPermission | null;
  riskLevel: 0 | 1 | 2;
  autoExecute: false;
  description: string;
};

export const KOMPIS_BOOKABLE_TOOLS: readonly KompisToolDefinition[] = [
  {
    id: "booking.summarize_capacity",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    requiredPermission: "booking.view",
    riskLevel: 0,
    autoExecute: false,
    description: "Summarize bookable object capacity and remaining seats in the plan.",
  },
  {
    id: "booking.suggest_open_slots",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    requiredPermission: "booking.view",
    riskLevel: 0,
    autoExecute: false,
    description: "Suggest open appointment windows without creating holds.",
  },
  {
    id: "booking.prepare_hold",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    requiredPermission: "booking.manage_appointments",
    riskLevel: 2,
    autoExecute: false,
    description: "Prepare an appointment hold for human confirmation.",
  },
  {
    id: "booking.explain_policy",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    requiredPermission: "booking.view",
    riskLevel: 0,
    autoExecute: false,
    description: "Explain cancellation and deposit policies in business language.",
  },
  {
    id: "rental.summarize_capacity",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    requiredPermission: "rental.view",
    riskLevel: 0,
    autoExecute: false,
    description: "Summarize rental asset capacity and plan usage.",
  },
  {
    id: "rental.prepare_reservation",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    requiredPermission: "rental.manage_reservations",
    riskLevel: 2,
    autoExecute: false,
    description: "Prepare a rental reservation draft for approval.",
  },
  {
    id: "rental.explain_handover",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    requiredPermission: "rental.handover",
    riskLevel: 1,
    autoExecute: false,
    description: "Explain handover checklist and photo evidence expectations.",
  },
  {
    id: "rental.flag_return_due",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    requiredPermission: "rental.view",
    riskLevel: 0,
    autoExecute: false,
    description: "Flag reservations approaching return without changing state.",
  },
  {
    id: "cross_product.explain_collision",
    productKey: "cross_product",
    requiredPermission: null,
    riskLevel: 0,
    autoExecute: false,
    description: "Explain why Booking and Rental cannot occupy the same object window.",
  },
] as const;

export type CapacityCompanionInsight = {
  observation: string;
  explanation: string;
  impact: string;
  recommendation: string;
  effort: "low" | "moderate" | "high";
  value: string;
  tone: "green" | "amber" | "red" | "unknown";
  used: number;
  maxObjects: number | null;
  tier: CapacityTier;
  productKey: AipifyBookableProductKey;
};

export function buildCapacityCompanionInsight(input: {
  entitlement: ProductEntitlementState;
  objects: readonly BookableObject[];
}): CapacityCompanionInsight {
  const used = countActiveObjects(
    input.objects,
    input.entitlement.productKey,
    input.entitlement.tenantId,
  );
  const max = input.entitlement.maxObjects;
  const tone = capacityUsageTone(used, max);
  const productLabel =
    input.entitlement.productKey === AIPIFY_RENTAL_PRODUCT_KEY ? "Rental" : "Booking";

  if (!input.entitlement.active) {
    return {
      observation: `${productLabel} is not active for this organization.`,
      explanation: "The product entitlement is inactive, so capacity cannot be used yet.",
      impact: "Teams cannot enable objects or accept new reservations in this product.",
      recommendation: "Open Packages & billing to activate the product when ready.",
      effort: "moderate",
      value: "Restores operational capacity without mixing merchant payments into Aipify Stripe.",
      tone: "unknown",
      used,
      maxObjects: max,
      tier: input.entitlement.tier,
      productKey: input.entitlement.productKey,
    };
  }

  if (tone === "red") {
    return {
      observation: `${productLabel} capacity is full (${used}${max == null ? "" : ` of ${max}`}).`,
      explanation: "Active objects already consume the licensed object capacity for this tier.",
      impact: "New enablements will be denied until an object is archived or the plan is upgraded.",
      recommendation: "Archive unused objects or upgrade the capacity tier before the next intake.",
      effort: "moderate",
      value: "Prevents overselling inventory and failed enablement at peak demand.",
      tone,
      used,
      maxObjects: max,
      tier: input.entitlement.tier,
      productKey: input.entitlement.productKey,
    };
  }

  if (tone === "amber") {
    return {
      observation: `${productLabel} capacity is approaching the plan limit (${used} of ${max}).`,
      explanation: "Usage is at or above 80% of licensed objects.",
      impact: "A short surge of new objects may hit the ceiling without an upgrade path ready.",
      recommendation: "Review which objects are still needed and prepare an upgrade if growth continues.",
      effort: "low",
      value: "Keeps scheduling reliable before customers feel a hard stop.",
      tone,
      used,
      maxObjects: max,
      tier: input.entitlement.tier,
      productKey: input.entitlement.productKey,
    };
  }

  return {
    observation: `${productLabel} capacity is healthy (${used}${max == null ? "" : ` of ${max}`}).`,
    explanation: "Licensed object capacity has room for additional active inventory.",
    impact: "Teams can enable more objects within the current plan.",
    recommendation: "Continue normal operations; revisit capacity only when usage trends upward.",
    effort: "low",
    value: "Maintains calm operations without premature upgrades.",
    tone,
    used,
    maxObjects: max,
    tier: input.entitlement.tier,
    productKey: input.entitlement.productKey,
  };
}

export function listKompisToolsForProduct(
  productKey: AipifyBookableProductKey | "cross_product",
): readonly KompisToolDefinition[] {
  return KOMPIS_BOOKABLE_TOOLS.filter(
    (t) => t.productKey === productKey || t.productKey === "cross_product",
  );
}
