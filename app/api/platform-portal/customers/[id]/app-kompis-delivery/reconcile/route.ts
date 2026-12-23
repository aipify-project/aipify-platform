import { NextResponse } from "next/server";
import {
  mapAppKompisDeliveryRpcError,
  parseDeliverAppKompisInput,
  parsePlatformPortalAppKompisReconcileResult,
} from "@/lib/platform-portal/app-kompis-delivery";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) =>
  NextResponse.json({ error: code, code }, { status, headers });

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
      "reconcile_platform_customer_app_and_website_kompis",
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
    const parsed = parsePlatformPortalAppKompisReconcileResult(data);
    if (!parsed) return fail(500, "unknown");
    const status =
      parsed.deliveryStatus === "awaiting_confirmation" ? 202 : parsed.created ? 201 : 200;
    return NextResponse.json(parsed, { status, headers });
  } catch {
    return fail(500, "unknown");
  }
}
