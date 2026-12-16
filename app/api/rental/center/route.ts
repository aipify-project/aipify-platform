import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildRentalCenterV7Response } from "@/lib/aipify-booking-rental/v7/rental-center";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";

/**
 * Rental APP center — authenticated.
 * V7: labeled fixture shell only; never claims LIVE durable rental state.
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

    return NextResponse.json({
      ...payload,
      durable_overlap_verified: BOOKING_DURABLE_SAFETY_VERIFIED,
      checkout_open: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    });
  } catch {
    return NextResponse.json(
      { found: false, error: "Failed to load Aipify Rental Center" },
      { status: 500 },
    );
  }
}
