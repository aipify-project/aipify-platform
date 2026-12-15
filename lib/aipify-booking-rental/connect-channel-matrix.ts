/**
 * Connect channel capability matrix — Booking, Rental, Calendar.
 * Declares what each channel may do; runtime adapters remain separate.
 */

import type { AipifyBookableProductKey } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";

export const CONNECT_CHANNELS = [
  "web_widget",
  "page_studio",
  "kompis_chat",
  "calendar_sync",
  "email_confirmations",
  "sms_reminders",
  "partner_api",
  "mobile_deep_link",
] as const;

export type ConnectChannel = (typeof CONNECT_CHANNELS)[number];

export type ChannelCapability =
  | "discover_availability"
  | "create_hold"
  | "confirm_booking"
  | "cancel_booking"
  | "create_rental_draft"
  | "confirm_rental"
  | "handover_checklist"
  | "read_calendar"
  | "write_calendar_block"
  | "merchant_payment_status_read"
  | "merchant_payment_initiate"; // always false for Aipify

export type ChannelMatrixRow = {
  channel: ConnectChannel;
  productKey: AipifyBookableProductKey | "calendar";
  capabilities: readonly ChannelCapability[];
  requiresEntitlement: boolean;
  notes: string;
};

export const CONNECT_CHANNEL_MATRIX: readonly ChannelMatrixRow[] = [
  {
    channel: "web_widget",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_hold", "confirm_booking", "cancel_booking"],
    requiresEntitlement: true,
    notes: "Public booking widget; never initiates merchant payment.",
  },
  {
    channel: "web_widget",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_rental_draft", "confirm_rental"],
    requiresEntitlement: true,
    notes: "Public rental inquiry; deposit status is external evidence only.",
  },
  {
    channel: "page_studio",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_hold", "confirm_booking"],
    requiresEntitlement: true,
    notes: "Page Studio booking block binds to tenant installation.",
  },
  {
    channel: "page_studio",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_rental_draft"],
    requiresEntitlement: true,
    notes: "Page Studio rental block; approval remains in APP.",
  },
  {
    channel: "kompis_chat",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_hold"],
    requiresEntitlement: true,
    notes: "Kompis prepares holds; human confirms sensitive steps.",
  },
  {
    channel: "kompis_chat",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_rental_draft", "handover_checklist"],
    requiresEntitlement: true,
    notes: "Kompis prepares rental drafts and explains handover.",
  },
  {
    channel: "calendar_sync",
    productKey: "calendar",
    capabilities: ["read_calendar", "write_calendar_block"],
    requiresEntitlement: false,
    notes: "Universal calendar layer — blocks only, never replaces customer calendars.",
  },
  {
    channel: "email_confirmations",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["confirm_booking", "cancel_booking"],
    requiresEntitlement: true,
    notes: "Transactional confirmation templates; no payment initiation.",
  },
  {
    channel: "email_confirmations",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["confirm_rental"],
    requiresEntitlement: true,
    notes: "Rental confirmation and return reminders.",
  },
  {
    channel: "sms_reminders",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["confirm_booking"],
    requiresEntitlement: true,
    notes: "Optional SMS reminders when channel enabled.",
  },
  {
    channel: "sms_reminders",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["confirm_rental", "handover_checklist"],
    requiresEntitlement: true,
    notes: "Return-due nudges; never guilt-based.",
  },
  {
    channel: "partner_api",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: [
      "discover_availability",
      "create_hold",
      "confirm_booking",
      "cancel_booking",
      "merchant_payment_status_read",
    ],
    requiresEntitlement: true,
    notes: "Partner API read/write with tenant isolation; payment status only.",
  },
  {
    channel: "partner_api",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: [
      "discover_availability",
      "create_rental_draft",
      "confirm_rental",
      "merchant_payment_status_read",
    ],
    requiresEntitlement: true,
    notes: "merchant_payment_initiate is never granted.",
  },
  {
    channel: "mobile_deep_link",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_hold"],
    requiresEntitlement: true,
    notes: "Deep link into APP appointments with prepared context.",
  },
  {
    channel: "mobile_deep_link",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    capabilities: ["discover_availability", "create_rental_draft"],
    requiresEntitlement: true,
    notes: "Deep link into APP rental with prepared draft.",
  },
] as const;

export function channelAllows(
  channel: ConnectChannel,
  productKey: AipifyBookableProductKey | "calendar",
  capability: ChannelCapability,
): boolean {
  if (capability === "merchant_payment_initiate") return false;
  return CONNECT_CHANNEL_MATRIX.some(
    (row) =>
      row.channel === channel &&
      row.productKey === productKey &&
      row.capabilities.includes(capability),
  );
}

export function matrixForProduct(
  productKey: AipifyBookableProductKey | "calendar",
): readonly ChannelMatrixRow[] {
  return CONNECT_CHANNEL_MATRIX.filter((r) => r.productKey === productKey);
}

export function assertChannelCapability(input: {
  channel: ConnectChannel;
  productKey: AipifyBookableProductKey | "calendar";
  capability: ChannelCapability;
  entitlementActive: boolean;
}): { ok: true } | { ok: false; code: string } {
  if (input.capability === "merchant_payment_initiate") {
    return { ok: false, code: "merchant_payment_forbidden" };
  }
  const row = CONNECT_CHANNEL_MATRIX.find(
    (r) => r.channel === input.channel && r.productKey === input.productKey,
  );
  if (!row) return { ok: false, code: "channel_product_unsupported" };
  if (row.requiresEntitlement && !input.entitlementActive) {
    return { ok: false, code: "entitlement_inactive" };
  }
  if (!row.capabilities.includes(input.capability)) {
    return { ok: false, code: "capability_not_granted" };
  }
  return { ok: true };
}
