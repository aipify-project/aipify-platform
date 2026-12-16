import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildRentalCenterV7Response } from "@/lib/aipify-booking-rental/v7/rental-center";
import { buildV6OperationalSnapshot } from "@/lib/aipify-booking-rental/v6/operational-status";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";
import { BOOKING_V2_DURABLE_WRITERS_APPLIED } from "@/lib/aipify-booking-rental/v7/durable-runtime";

/**
 * Rental APP center — authenticated.
 * V7: labeled fixture shell only; never claims LIVE durable rental inventory state.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const section = searchParams.get("section") ?? "overview";
    void section;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ found: false, error: "Unauthorized" }, { status: 401 });
    }

    const payload = buildRentalCenterV7Response({ entitlementActive: false });
    const operational = buildV6OperationalSnapshot({
      bookingEntitlementActive: false,
      rentalEntitlementActive: false,
      rentalDurableSchemaVerified: false,
    });

    return NextResponse.json({
      ...payload,
      operational,
      durable_overlap_verified: BOOKING_DURABLE_SAFETY_VERIFIED,
      durable_writers_applied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
      checkout_open: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    });
  } catch {
    return NextResponse.json(
      { found: false, error: "Failed to load Aipify Rental Center" },
      { status: 500 },
    );
  }
}
