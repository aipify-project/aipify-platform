import { NextResponse } from "next/server";
import {
  AIPIFY_EMAIL_SALEPARTNER_DESTINATION,
} from "@/lib/aipify-product-attribution/email-system-footer";

export const dynamic = "force-dynamic";

/**
 * Canonical email recruitment track.
 * Fixed allowlisted destination only — never open redirect.
 * No recipient/tenant/email identifiers accepted or logged.
 * Fragment #apply is part of the Location URL for Growth Partners apply.
 * Scanner/prefetch hits are redirects only — they must not create registrations.
 */
export async function GET() {
  return NextResponse.redirect(AIPIFY_EMAIL_SALEPARTNER_DESTINATION, 302);
}
