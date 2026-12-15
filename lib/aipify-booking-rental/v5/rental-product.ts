/**
 * Aipify Rental complete product orchestration (V5).
 * Shared Core with Booking; independent entitlement and inventory.
 */

import type {
  BookableObject,
  ExternalPaymentStatus,
  ProductEntitlementState,
  RentalReservation,
} from "../types";
import { AIPIFY_RENTAL_PRODUCT_KEY, MERCHANT_PAYMENT_POLICY } from "../types";
import { assertCanEnableObject, countActiveObjects } from "../capacity";
import {
  applyRentalTransition,
  createRentalReservationDraft,
  rentalOverlaps,
} from "../rental-lifecycle";
import {
  assertNoSameProductRentalOverlap,
  assertRentalFreeOfBookingCollisions,
  type BookingHoldLike,
} from "../cross-product-locks";
import { rentalToCalendarBlock, shouldWriteCalendarBlock } from "../calendar-bridge";
import { hasPermission, type AppRole } from "../permissions";

export type RentalProductStore = {
  assets: BookableObject[];
  reservations: RentalReservation[];
  byIdempotency: Map<string, string>;
};

export type RentalProductContext = {
  entitlement: ProductEntitlementState;
  store: RentalProductStore;
  bookingHolds: BookingHoldLike[];
  role: AppRole;
};

export function createRentalProductContext(input: {
  entitlement: ProductEntitlementState;
  assets?: BookableObject[];
  role?: AppRole;
  bookingHolds?: BookingHoldLike[];
}): RentalProductContext {
  return {
    entitlement: input.entitlement,
    store: {
      assets: input.assets ? [...input.assets] : [],
      reservations: [],
      byIdempotency: new Map(),
    },
    bookingHolds: input.bookingHolds ?? [],
    role: input.role ?? "owner",
  };
}

function assertRentalAccess(
  ctx: RentalProductContext,
  permission:
    | "rental.view"
    | "rental.manage_assets"
    | "rental.manage_reservations"
    | "rental.handover"
    | "rental.maintenance"
    | "rental.approve_reservations",
): { ok: true } | { ok: false; code: string } {
  if (ctx.entitlement.productKey !== AIPIFY_RENTAL_PRODUCT_KEY) {
    return { ok: false, code: "wrong_product" };
  }
  if (!ctx.entitlement.active) return { ok: false, code: "entitlement_inactive" };
  if (!hasPermission(ctx.role, permission)) return { ok: false, code: "permission_denied" };
  return { ok: true };
}

export function enableRentalAsset(ctx: RentalProductContext, asset: BookableObject) {
  const access = assertRentalAccess(ctx, "rental.manage_assets");
  if (!access.ok) return access;
  const gate = assertCanEnableObject({
    entitlement: ctx.entitlement,
    objects: ctx.store.assets,
    candidate: asset,
  });
  if (!gate.ok) return gate;
  const idx = ctx.store.assets.findIndex((a) => a.objectId === asset.objectId);
  if (idx >= 0) ctx.store.assets[idx] = asset;
  else ctx.store.assets.push(asset);
  return gate;
}

export function listRentalAvailability(input: {
  ctx: RentalProductContext;
  assetObjectId: string;
  startUtcIso: string;
  endUtcIso: string;
}): { ok: true; available: boolean } | { ok: false; code: string } {
  const access = assertRentalAccess(input.ctx, "rental.view");
  if (!access.ok) return access;
  const asset = input.ctx.store.assets.find((a) => a.objectId === input.assetObjectId);
  if (!asset || asset.status === "archived" || asset.status === "draft") {
    return { ok: true, available: false };
  }
  if (asset.status === "blocked_maintenance") return { ok: true, available: false };

  const draft = createRentalReservationDraft({
    reservationId: "avail_probe",
    tenantId: input.ctx.entitlement.tenantId,
    assetObjectId: input.assetObjectId,
    customerRef: "probe",
    startUtcIso: input.startUtcIso,
    endUtcIso: input.endUtcIso,
    idempotencyKey: `avail:${input.assetObjectId}:${input.startUtcIso}`,
    correlationId: "avail_probe",
  });

  const same = assertNoSameProductRentalOverlap({
    tenantId: input.ctx.entitlement.tenantId,
    candidate: { ...draft, status: "held" },
    existing: input.ctx.store.reservations,
  });
  if (!same.ok) return { ok: true, available: false };

  const cross = assertRentalFreeOfBookingCollisions({
    tenantId: input.ctx.entitlement.tenantId,
    objects: input.ctx.store.assets,
    candidate: draft,
    bookingHolds: input.ctx.bookingHolds,
  });
  if (!cross.ok) return { ok: true, available: false };

  return { ok: true, available: true };
}

export function createRentalReservation(input: {
  ctx: RentalProductContext;
  reservationId: string;
  assetObjectId: string;
  customerRef: string;
  startUtcIso: string;
  endUtcIso: string;
  idempotencyKey: string;
  correlationId: string;
  requireApproval?: boolean;
}) {
  const access = assertRentalAccess(input.ctx, "rental.manage_reservations");
  if (!access.ok) return { ok: false as const, code: access.code };

  const priorId = input.ctx.store.byIdempotency.get(input.idempotencyKey);
  if (priorId) {
    const prior = input.ctx.store.reservations.find((r) => r.reservationId === priorId);
    if (prior) return { ok: true as const, reservation: prior, replay: true as const };
    return { ok: false as const, code: "idempotency_conflict" };
  }

  const avail = listRentalAvailability({
    ctx: input.ctx,
    assetObjectId: input.assetObjectId,
    startUtcIso: input.startUtcIso,
    endUtcIso: input.endUtcIso,
  });
  if (!avail.ok) return { ok: false as const, code: avail.code };
  if (!avail.available) return { ok: false as const, code: "unavailable" };

  let reservation = createRentalReservationDraft({
    reservationId: input.reservationId,
    tenantId: input.ctx.entitlement.tenantId,
    assetObjectId: input.assetObjectId,
    customerRef: input.customerRef,
    startUtcIso: input.startUtcIso,
    endUtcIso: input.endUtcIso,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
  });

  const request = applyRentalTransition(reservation, { type: "request" });
  if (!request.ok) return { ok: false as const, code: request.code };
  reservation = request.reservation;

  if (input.requireApproval !== false) {
    const pending = applyRentalTransition(reservation, { type: "submit_for_approval" });
    if (!pending.ok) return { ok: false as const, code: pending.code };
    reservation = pending.reservation;
  } else {
    const confirmed = applyRentalTransition(reservation, { type: "confirm" });
    if (!confirmed.ok) return { ok: false as const, code: confirmed.code };
    reservation = confirmed.reservation;
  }

  input.ctx.store.reservations.push(reservation);
  input.ctx.store.byIdempotency.set(input.idempotencyKey, reservation.reservationId);
  return { ok: true as const, reservation, replay: false as const };
}

export function approveRentalReservation(ctx: RentalProductContext, reservationId: string) {
  const access = assertRentalAccess(ctx, "rental.approve_reservations");
  if (!access.ok) return { ok: false as const, code: access.code };
  const idx = ctx.store.reservations.findIndex((r) => r.reservationId === reservationId);
  if (idx < 0) return { ok: false as const, code: "not_found" };
  const next = applyRentalTransition(ctx.store.reservations[idx]!, { type: "confirm" });
  if (!next.ok) return { ok: false as const, code: next.code };
  ctx.store.reservations[idx] = next.reservation;
  return { ok: true as const, reservation: next.reservation };
}

export function extendRentalReservation(input: {
  ctx: RentalProductContext;
  reservationId: string;
  newEndUtcIso: string;
}) {
  const access = assertRentalAccess(input.ctx, "rental.manage_reservations");
  if (!access.ok) return { ok: false as const, code: access.code };
  const idx = input.ctx.store.reservations.findIndex(
    (r) => r.reservationId === input.reservationId,
  );
  if (idx < 0) return { ok: false as const, code: "not_found" };
  const current = input.ctx.store.reservations[idx]!;
  if (Date.parse(input.newEndUtcIso) <= Date.parse(current.endUtcIso)) {
    return { ok: false as const, code: "invalid_extension" };
  }

  const probe = { ...current, endUtcIso: input.newEndUtcIso };
  for (const other of input.ctx.store.reservations) {
    if (other.reservationId === current.reservationId) continue;
    if (other.assetObjectId !== current.assetObjectId) continue;
    if (["cancelled", "expired", "completed"].includes(other.status)) continue;
    if (rentalOverlaps(probe, other)) {
      const conflict = applyRentalTransition(current, { type: "flag_extension_conflict" });
      if (conflict.ok) input.ctx.store.reservations[idx] = conflict.reservation;
      return { ok: false as const, code: "extension_conflict" };
    }
  }

  const updated = {
    ...current,
    endUtcIso: input.newEndUtcIso,
    updatedAtIso: new Date().toISOString(),
  };
  input.ctx.store.reservations[idx] = updated;
  return { ok: true as const, reservation: updated };
}

export function completeHandover(input: {
  ctx: RentalProductContext;
  reservationId: string;
  photoCount?: number;
}) {
  const access = assertRentalAccess(input.ctx, "rental.handover");
  if (!access.ok) return { ok: false as const, code: access.code };
  const idx = input.ctx.store.reservations.findIndex(
    (r) => r.reservationId === input.reservationId,
  );
  if (idx < 0) return { ok: false as const, code: "not_found" };
  let reservation = input.ctx.store.reservations[idx]!;

  for (const step of [
    { type: "prepare_handover" as const },
    { type: "complete_condition_checklist" as const },
    { type: "add_photo_evidence" as const, count: input.photoCount ?? 2 },
    { type: "start_use" as const },
  ]) {
    const next = applyRentalTransition(reservation, step);
    if (!next.ok) return { ok: false as const, code: next.code };
    reservation = next.reservation;
  }
  input.ctx.store.reservations[idx] = reservation;
  return { ok: true as const, reservation };
}

export function completeReturn(input: {
  ctx: RentalProductContext;
  reservationId: string;
  enterMaintenance?: boolean;
}) {
  const access = assertRentalAccess(input.ctx, "rental.handover");
  if (!access.ok) return { ok: false as const, code: access.code };
  const idx = input.ctx.store.reservations.findIndex(
    (r) => r.reservationId === input.reservationId,
  );
  if (idx < 0) return { ok: false as const, code: "not_found" };
  let reservation = input.ctx.store.reservations[idx]!;

  for (const step of [
    { type: "mark_returned" as const },
    ...(input.enterMaintenance
      ? [{ type: "enter_maintenance" as const }]
      : [{ type: "complete" as const }]),
  ]) {
    const next = applyRentalTransition(reservation, step);
    if (!next.ok) return { ok: false as const, code: next.code };
    reservation = next.reservation;
  }

  if (input.enterMaintenance) {
    const assetIdx = input.ctx.store.assets.findIndex(
      (a) => a.objectId === reservation.assetObjectId,
    );
    if (assetIdx >= 0) {
      input.ctx.store.assets[assetIdx] = {
        ...input.ctx.store.assets[assetIdx]!,
        status: "blocked_maintenance",
      };
    }
  }

  input.ctx.store.reservations[idx] = reservation;
  return { ok: true as const, reservation };
}

export function setExternalPaymentEvidence(input: {
  ctx: RentalProductContext;
  reservationId: string;
  paymentStatus: ExternalPaymentStatus;
  depositStatus?: ExternalPaymentStatus;
}) {
  if (MERCHANT_PAYMENT_POLICY.aipifyCollectsMerchantFunds) {
    return { ok: false as const, code: "merchant_payment_policy_violation" };
  }
  const access = assertRentalAccess(input.ctx, "rental.manage_reservations");
  if (!access.ok) return { ok: false as const, code: access.code };
  const idx = input.ctx.store.reservations.findIndex(
    (r) => r.reservationId === input.reservationId,
  );
  if (idx < 0) return { ok: false as const, code: "not_found" };
  let reservation = input.ctx.store.reservations[idx]!;
  const pay = applyRentalTransition(reservation, {
    type: "set_external_payment",
    status: input.paymentStatus,
  });
  if (!pay.ok) return { ok: false as const, code: pay.code };
  reservation = pay.reservation;
  if (input.depositStatus) {
    const dep = applyRentalTransition(reservation, {
      type: "set_deposit",
      status: input.depositStatus,
    });
    if (!dep.ok) return { ok: false as const, code: dep.code };
    reservation = dep.reservation;
  }
  input.ctx.store.reservations[idx] = reservation;
  return { ok: true as const, reservation };
}

export function listRentalHistory(ctx: RentalProductContext, customerRef?: string) {
  const access = assertRentalAccess(ctx, "rental.view");
  if (!access.ok) return [];
  return ctx.store.reservations
    .filter(
      (r) =>
        r.tenantId === ctx.entitlement.tenantId &&
        (!customerRef || r.customerRef === customerRef),
    )
    .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
}

export function listRentalCalendarBlocks(ctx: RentalProductContext) {
  const access = assertRentalAccess(ctx, "rental.view");
  if (!access.ok) return [];
  return ctx.store.reservations
    .filter((r) => shouldWriteCalendarBlock(r.status))
    .map((r) =>
      rentalToCalendarBlock({
        reservation: r,
        title: `Rental ${r.assetObjectId}`,
        canonicalResourceId:
          ctx.store.assets.find((a) => a.objectId === r.assetObjectId)?.canonicalResourceId ??
          null,
      }),
    );
}

export function rentalProductCapacitySnapshot(ctx: RentalProductContext) {
  return {
    used: countActiveObjects(
      ctx.store.assets,
      AIPIFY_RENTAL_PRODUCT_KEY,
      ctx.entitlement.tenantId,
    ),
    maxObjects: ctx.entitlement.maxObjects,
    active: ctx.entitlement.active,
  };
}
