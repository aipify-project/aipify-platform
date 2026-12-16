import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_DURABLE_SAFETY_VERIFIED,
} from "@/lib/appointment-booking-engine/v2/types";
import { buildV6OperationalSnapshot } from "@/lib/aipify-booking-rental/v6/operational-status";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  bookingWritersReady,
  buildV7RuntimeFlags,
} from "@/lib/aipify-booking-rental/v7/durable-runtime";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const section = searchParams.get("section") ?? "overview";
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc("get_organization_appointment_center", {
      p_section: section,
    });
    if (error) return NextResponse.json({ found: false, error: error.message }, { status: 400 });

    const operational = buildV6OperationalSnapshot({
      bookingEntitlementActive: false,
      rentalEntitlementActive: false,
      rentalDurableSchemaVerified: false,
    });

    return NextResponse.json({
      ...(data && typeof data === "object" ? data : { found: true, data }),
      evidence_source: "apt610_rpc",
      v6_operational: {
        durable_overlap_verified: BOOKING_DURABLE_SAFETY_VERIFIED,
        booking_activation_enabled: BOOKING_ACTIVATION_ENABLED,
        checkout_open: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
        snapshot: operational,
      },
      v7_runtime: {
        writers_applied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
        writers_ready: bookingWritersReady(),
        flags: buildV7RuntimeFlags(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load Appointment Booking Center" }, { status: 500 });
  }
}
