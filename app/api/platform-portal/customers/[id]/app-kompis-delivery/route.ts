import { NextResponse } from "next/server";
import {
  mapAppKompisDeliveryRpcError,
  parseDeliverAppKompisInput,
  parsePlatformPortalAppKompisDeliveryResult,
  parsePlatformPortalAppKompisDeliveryStatus,
} from "@/lib/platform-portal/app-kompis-delivery";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) =>
  NextResponse.json({ error: code, code }, { status, headers });

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!UUID.test(id ?? "")) return fail(400, "invalid_customer");
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail(401, "unauthorized");
    const { data, error } = await supabase.rpc(
      "get_platform_portal_app_kompis_delivery_status",
      { p_customer_id: id },
    );
    if (error) {
      const mapped = mapAppKompisDeliveryRpcError(error.message);
      return fail(mapped.status, mapped.code);
    }
    if (data == null) return fail(404, "customer_not_found");
    const parsed = parsePlatformPortalAppKompisDeliveryStatus(data);
    return parsed
      ? NextResponse.json(parsed, { headers })
      : fail(500, "unknown");
  } catch {
    return fail(500, "unknown");
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail(401, "unauthorized");
    const input = parseDeliverAppKompisInput(id ?? "", await request.json().catch(() => null));
    if (!input.ok) return fail(400, input.code);
    const { data, error } = await supabase.rpc(
      "deliver_platform_customer_app_and_website_kompis",
      {
        p_customer_id: input.value.customerId,
        p_internal_reason: input.value.internalReason,
        p_confirmation: input.value.confirmation,
        p_idempotency_key: input.value.idempotencyKey,
      },
    );
    if (error) {
      const mapped = mapAppKompisDeliveryRpcError(error.message);
      return fail(mapped.status, mapped.code);
    }
    const parsed = parsePlatformPortalAppKompisDeliveryResult(data);
    if (!parsed) return fail(500, "unknown");
    const status =
      parsed.deliveryStatus === "awaiting_confirmation" ? 202 : parsed.created ? 201 : 200;
    return NextResponse.json(parsed, { status, headers });
  } catch {
    return fail(500, "unknown");
  }
}
