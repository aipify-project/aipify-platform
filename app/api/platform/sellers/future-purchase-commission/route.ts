import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { createClient } from "@/lib/supabase/server";
import {
  FUTURE_PURCHASE_COMMISSION_CORE,
  emptyFuturePurchasePolicySnapshot,
  isFuturePurchaseCommissionModel,
  parseFuturePurchasePolicySnapshot,
} from "@/lib/sales-partner-commercial-product/future-purchase-commission-policy";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const { data, error } = await supabase.rpc(FUTURE_PURCHASE_COMMISSION_CORE.getAipify);
    if (error) {
      return NextResponse.json(
        {
          ok: true,
          coreReady: false,
          economicActivation: "not_activated",
          futurePurchase: emptyFuturePurchasePolicySnapshot(),
          notice: "future_purchase_policy_core_pending",
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const parsed = parseFuturePurchasePolicySnapshot(data);
    return NextResponse.json(
      {
        ok: true,
        coreReady: true,
        economicActivation: parsed.economicActivation,
        futurePurchase: parsed,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "future_purchase_policy_load_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!isFuturePurchaseCommissionModel(body?.model)) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "invalid_future_purchase_model" },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(FUTURE_PURCHASE_COMMISSION_CORE.upsertAipify, {
      p_model: body.model,
      p_duration_value:
        typeof body.durationValue === "number" && Number.isInteger(body.durationValue)
          ? body.durationValue
          : null,
      p_duration_unit: typeof body.durationUnit === "string" ? body.durationUnit : null,
      p_duration_start: typeof body.durationStart === "string" ? body.durationStart : null,
      p_duration_open_ended: body.durationOpenEnded === true,
      p_renewal_choice: typeof body.renewalChoice === "string" ? body.renewalChoice : null,
      p_idempotency_key:
        typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : `csp-future-purchase:${Date.now()}`,
    });
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          economicActivation: "not_activated",
          error: "future_purchase_policy_writer_not_activated",
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const parsed = parseFuturePurchasePolicySnapshot(data);
    return NextResponse.json(
      {
        ok: true,
        persisted: parsed.persisted,
        economicActivation: "not_activated",
        futurePurchase: parsed,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "future_purchase_policy_save_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
