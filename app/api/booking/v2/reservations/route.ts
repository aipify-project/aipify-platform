import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  durableHoldReservation,
  durableListReservations,
} from "@/lib/aipify-booking-rental/v7/durable-repository";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  bookingWritersReady,
  buildV7RuntimeFlags,
} from "@/lib/aipify-booking-rental/v7/durable-runtime";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") ?? "50");
    const listed = await durableListReservations(supabase, limit);

    return NextResponse.json({
      ...listed,
      writersApplied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
      writersReady: bookingWritersReady(),
      checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
      v7: buildV7RuntimeFlags(),
    });
  } catch {
    return NextResponse.json({ error: "Failed to list durable reservations" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    const result = await durableHoldReservation(supabase, {
      serviceId: String(body.serviceId ?? ""),
      staffId: body.staffId == null ? null : String(body.staffId),
      resourceId: body.resourceId == null ? null : String(body.resourceId),
      customerRef: String(body.customerRef ?? ""),
      startAtIso: String(body.startAtIso ?? ""),
      endAtIso: String(body.endAtIso ?? ""),
      bufferBeforeMinutes: Number(body.bufferBeforeMinutes ?? 0),
      bufferAfterMinutes: Number(body.bufferAfterMinutes ?? 0),
      timezone: String(body.timezone ?? "UTC"),
      holdExpiresAtIso: body.holdExpiresAtIso == null ? null : String(body.holdExpiresAtIso),
      idempotencyKey: String(body.idempotencyKey ?? ""),
      correlationId: String(body.correlationId ?? ""),
      paymentRequired: Boolean(body.paymentRequired),
    });

    const status = result.ok ? 200 : result.code === "writers_not_applied" ? 503 : 409;
    return NextResponse.json(
      {
        ...result,
        writersApplied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
        checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
        v7: buildV7RuntimeFlags(),
      },
      { status },
    );
  } catch {
    return NextResponse.json({ error: "Failed to hold durable reservation" }, { status: 500 });
  }
}
