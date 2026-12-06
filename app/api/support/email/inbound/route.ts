import { NextRequest, NextResponse } from "next/server";
import {
  decideSupportInboundDisposition,
  getSupportInboundGateState,
  SUPPORT_INBOUND_EMAIL_ENABLED,
} from "@/lib/platform-portal/support-center/inbound-email-contract";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Support inbound Resend webhook — fail-closed.
 * Reuses existing Resend webhook secret family. Does not claim association PASS
 * while SUPPORT_INBOUND_EMAIL_ENABLED is false.
 */
export async function POST(request: NextRequest) {
  const gates = getSupportInboundGateState();
  if (!SUPPORT_INBOUND_EMAIL_ENABLED) {
    return NextResponse.json(
      {
        accepted: false,
        reason: "inbound_disabled",
        disposition: "disabled",
        gates,
        note: "Secure web guest reply ≠ inbound email. Awaiting owner YES after outbound Staging PASS.",
      },
      { status: 503, headers: NO_STORE },
    );
  }

  // Signature / correlation implementation stays gated until enablement YES.
  // Do not trust From / Subject. Do not attach without correlation proof.
  void request;
  const disposition = decideSupportInboundDisposition({
    inboundEnabled: true,
    signatureOk: false,
    ticketCorrelationFound: false,
    nonHuman: false,
    duplicateEvent: false,
  });

  return NextResponse.json(
    {
      accepted: false,
      reason: "awaiting_correlation_implementation_after_yes",
      disposition,
      gates,
    },
    { status: 501, headers: NO_STORE },
  );
}

export async function GET() {
  return NextResponse.json(getSupportInboundGateState(), { headers: NO_STORE });
}
