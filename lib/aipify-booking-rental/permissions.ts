/**
 * User permissions for Aipify Booking and Aipify Rental — independent product scopes.
 * Maps to APP role gates; Core RPCs remain YES-gated for durable enforcement.
 */

import type { AipifyBookableProductKey } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";

export const BOOKING_PERMISSIONS = [
  "booking.view",
  "booking.manage_objects",
  "booking.manage_appointments",
  "booking.manage_availability",
  "booking.manage_policies",
  "booking.view_reports",
  "booking.approve_holds",
  "booking.connect_channels",
] as const;

export const RENTAL_PERMISSIONS = [
  "rental.view",
  "rental.manage_assets",
  "rental.manage_reservations",
  "rental.handover",
  "rental.maintenance",
  "rental.view_reports",
  "rental.approve_reservations",
  "rental.connect_channels",
] as const;

export type BookingPermission = (typeof BOOKING_PERMISSIONS)[number];
export type RentalPermission = (typeof RENTAL_PERMISSIONS)[number];
export type BookableProductPermission = BookingPermission | RentalPermission;

export type AppRole = "owner" | "admin" | "support" | "staff" | "read_only";

const ROLE_GRANTS: Record<AppRole, ReadonlySet<BookableProductPermission>> = {
  owner: new Set([...BOOKING_PERMISSIONS, ...RENTAL_PERMISSIONS]),
  admin: new Set([...BOOKING_PERMISSIONS, ...RENTAL_PERMISSIONS]),
  support: new Set([
    "booking.view",
    "booking.manage_appointments",
    "booking.approve_holds",
    "rental.view",
    "rental.manage_reservations",
    "rental.approve_reservations",
    "rental.handover",
  ]),
  staff: new Set([
    "booking.view",
    "booking.manage_appointments",
    "rental.view",
    "rental.manage_reservations",
    "rental.handover",
  ]),
  read_only: new Set(["booking.view", "rental.view", "booking.view_reports", "rental.view_reports"]),
};

export function permissionsForRole(role: AppRole): readonly BookableProductPermission[] {
  return [...ROLE_GRANTS[role]];
}

export function hasPermission(role: AppRole, permission: BookableProductPermission): boolean {
  return ROLE_GRANTS[role].has(permission);
}

export function productKeyForPermission(
  permission: BookableProductPermission,
): AipifyBookableProductKey {
  return permission.startsWith("rental.")
    ? AIPIFY_RENTAL_PRODUCT_KEY
    : AIPIFY_BOOKING_PRODUCT_KEY;
}

export function assertProductPermission(input: {
  role: AppRole;
  permission: BookableProductPermission;
  entitlementActive: boolean;
}): { ok: true } | { ok: false; code: "permission_denied" | "entitlement_inactive" } {
  if (!input.entitlementActive) return { ok: false, code: "entitlement_inactive" };
  if (!hasPermission(input.role, input.permission)) return { ok: false, code: "permission_denied" };
  return { ok: true };
}

/** Default nav visibility — product entitlement + view permission. */
export function canSeeProductNav(input: {
  role: AppRole;
  productKey: AipifyBookableProductKey;
  entitlementActive: boolean;
}): boolean {
  if (!input.entitlementActive) return false;
  const view =
    input.productKey === AIPIFY_RENTAL_PRODUCT_KEY ? "rental.view" : "booking.view";
  return hasPermission(input.role, view);
}
