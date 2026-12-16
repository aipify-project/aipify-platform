import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildRentalCenterResponse } from "@/lib/aipify-booking-rental/v6/rental-center";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

/**
 * Rental APP center — authenticated, tenant-scoped.
 * Returns honest fixture/durable_blocked status until entitlement + SQL YES.
 * No invented LIVE operational claim.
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

    // Entitlement activation and rental durable RPC are YES-gated.
    // Do not call a missing RPC or invent active entitlements.
    const payload = buildRentalCenterResponse({
      entitlementActive: false,
      rentalDurableSchemaVerified: false,
    });

    return NextResponse.json({
      ...payload,
      durable_overlap_verified: BOOKING_DURABLE_SAFETY_VERIFIED,
      checkout_open: false,
    });
  } catch {
    return NextResponse.json(
      { found: false, error: "Failed to load Aipify Rental Center" },
      { status: 500 },
    );
  }
}
