import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadSharedCalendarProjection } from "@/lib/aipify-booking-rental/v7/shared-calendar-runtime";
import { buildV7RuntimeFlags } from "@/lib/aipify-booking-rental/v7/durable-runtime";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const fromIso = String(searchParams.get("from") ?? "");
    const toIso = String(searchParams.get("to") ?? "");
    if (!fromIso || !toIso) {
      return NextResponse.json(
        { error: "from and to query parameters are required (ISO timestamps)" },
        { status: 400 },
      );
    }

    const projection = await loadSharedCalendarProjection(supabase, { fromIso, toIso });
    const status = projection.ok ? 200 : 503;

    return NextResponse.json(
      {
        ...projection,
        checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
        v7: buildV7RuntimeFlags(),
      },
      { status },
    );
  } catch {
    return NextResponse.json({ error: "Failed shared calendar projection" }, { status: 500 });
  }
}
