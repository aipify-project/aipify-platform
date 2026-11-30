import { NextResponse } from "next/server";
import {
  AIPIFY_EMAIL_SALEPARTNER_DESTINATION,
} from "@/lib/aipify-product-attribution/email-system-footer";
import { recordEmailSalepartnerTrackHit } from "@/lib/communication/activation/email-salepartner-track-persistence";

export const dynamic = "force-dynamic";

/**
 * Canonical email recruitment track.
 * Fixed allowlisted destination only — never open redirect.
 * No recipient/tenant/email identifiers accepted or logged.
 * Fragment #apply is part of the Location URL for Growth Partners apply.
 * Scanner/prefetch hits are redirects only — they must not create registrations.
 * Durable persistence stays OFF until exact owner YES.
 */
export async function GET(request: Request) {
  recordEmailSalepartnerTrackHit({
    userAgent: request.headers.get("user-agent"),
  });
  return NextResponse.redirect(AIPIFY_EMAIL_SALEPARTNER_DESTINATION, 302);
}
