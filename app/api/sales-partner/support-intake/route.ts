import { NextRequest, NextResponse } from "next/server";
import {
  getMerchantSupportIntakeGateState,
  httpStatusForMerchantIntakeDenial,
  submitMerchantSupportIntake,
} from "@/lib/support-intake/merchant-intake";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Merchant Sales Partner → Aipify Support.
 * Fail-closed until sealed merchant RPC is applied and activated.
 * Never accepts organization / program / tenant IDs from the client body.
 * Growth Partner intake remains /api/certified-sales-partner/support-intake.
 */
export async function POST(request: NextRequest) {
  const gate = getMerchantSupportIntakeGateState();
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", code: "unauthorized", ...gate },
        { status: 401, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "Invalid request.", code: "validation", ...gate },
        { status: 400, headers: NO_STORE },
      );
    }

    if (
      body.partner_id != null ||
      body.partnerId != null ||
      body.tenant_id != null ||
      body.company_id != null ||
      body.organization_id != null ||
      body.program_id != null ||
      body.programId != null
    ) {
      return NextResponse.json(
        {
          error: "Client-supplied program or tenant identifiers are not allowed.",
          code: "forbidden",
          ...gate,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const subject = typeof body.subject === "string" ? body.subject : "";
    const message =
      typeof body.message === "string"
        ? body.message
        : typeof body.description === "string"
          ? body.description
          : "";

    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 8
        ? body.idempotencyKey.trim().slice(0, 120)
        : randomUUID();

    // Program/membership resolution stays fail-closed until Core RPC + resolver YES.
    // Do not invent a membership row from the client.
    const result = await submitMerchantSupportIntake({
      payload: {
        subject,
        message,
        category: typeof body.category === "string" ? body.category : "general",
        priority: typeof body.priority === "string" ? body.priority : "normal",
      },
      actor: {
        userId: user.id,
        programId: "",
        membershipStatus: "unknown",
        role: "unknown",
      },
      rpc: supabase,
      idempotencyKey,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.message,
          code: result.code,
          ...gate,
          live: false,
        },
        { status: httpStatusForMerchantIntakeDenial(result.code), headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ...gate,
        ok: true,
        live: true,
        ticketId: result.ticketId,
        ticketNumber: result.ticketNumber,
        channel: result.channel,
        programKind: result.programKind,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      {
        error: "Merchant Support intake is unavailable.",
        code: "unknown",
        ...gate,
        live: false,
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function GET() {
  return NextResponse.json(getMerchantSupportIntakeGateState(), {
    status: 200,
    headers: NO_STORE,
  });
}
