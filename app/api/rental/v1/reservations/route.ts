import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  rentalAddMaintenanceBlock,
  rentalHoldReservation,
  rentalRecordHandoverEvent,
  rentalTransitionReservation,
  rentalUpsertAsset,
} from "@/lib/aipify-booking-rental/v7/rental-durable-repository";
import {
  RENTAL_DURABLE_SCHEMA_APPLIED,
  buildV7RuntimeFlags,
  rentalDurableReady,
} from "@/lib/aipify-booking-rental/v7/durable-runtime";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";

export async function GET() {
  return NextResponse.json({
    ok: false,
    code: rentalDurableReady() ? "use_calendar_or_center" : "rental_schema_not_applied",
    schemaApplied: RENTAL_DURABLE_SCHEMA_APPLIED,
    rentalReady: rentalDurableReady(),
    checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    evidenceSource: rentalDurableReady() ? "durable_sql" : "unavailable",
    v7: buildV7RuntimeFlags(),
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "hold");

    let result:
      | { ok: boolean; code?: string; evidenceSource?: string; [key: string]: unknown }
      | undefined;

    if (action === "upsert_asset") {
      result = await rentalUpsertAsset(supabase, {
        assetKey: String(body.assetKey ?? ""),
        title: String(body.title ?? ""),
        status: body.status == null ? undefined : String(body.status),
        canonicalResourceId:
          body.canonicalResourceId == null ? null : String(body.canonicalResourceId),
        category: body.category == null ? null : String(body.category),
        timezone: body.timezone == null ? undefined : String(body.timezone),
      });
    } else if (action === "hold") {
      result = await rentalHoldReservation(supabase, {
        assetId: String(body.assetId ?? ""),
        customerRef: String(body.customerRef ?? ""),
        startAtIso: String(body.startAtIso ?? ""),
        endAtIso: String(body.endAtIso ?? ""),
        timezone: String(body.timezone ?? "UTC"),
        holdExpiresAtIso: body.holdExpiresAtIso == null ? null : String(body.holdExpiresAtIso),
        idempotencyKey: String(body.idempotencyKey ?? ""),
        correlationId: String(body.correlationId ?? ""),
      });
    } else if (action === "transition") {
      result = await rentalTransitionReservation(supabase, {
        reservationId: String(body.reservationId ?? ""),
        toStatus: String(body.toStatus ?? ""),
        expectedRevision: Number(body.expectedRevision ?? 0),
      });
    } else if (action === "handover") {
      result = await rentalRecordHandoverEvent(supabase, {
        reservationId: String(body.reservationId ?? ""),
        eventType: String(body.eventType ?? ""),
        notes: body.notes == null ? undefined : String(body.notes),
        photoCount: body.photoCount == null ? undefined : Number(body.photoCount),
      });
    } else if (action === "maintenance") {
      result = await rentalAddMaintenanceBlock(supabase, {
        assetId: String(body.assetId ?? ""),
        startAtIso: String(body.startAtIso ?? ""),
        endAtIso: String(body.endAtIso ?? ""),
        reason: body.reason == null ? undefined : String(body.reason),
      });
    } else {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    const status = result.ok
      ? 200
      : result.code === "rental_schema_not_applied"
        ? 503
        : 409;

    return NextResponse.json(
      {
        ...result,
        schemaApplied: RENTAL_DURABLE_SCHEMA_APPLIED,
        checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
        v7: buildV7RuntimeFlags(),
      },
      { status },
    );
  } catch {
    return NextResponse.json({ error: "Failed rental durable write" }, { status: 500 });
  }
}
