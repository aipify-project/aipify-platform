import { NextResponse } from "next/server";
import { AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH } from "@/lib/aipify-product-attribution/email-system-footer";

export const dynamic = "force-dynamic";

/**
 * Legacy alias → canonical track path (single count surface).
 * Do not redirect straight to Growth Partners here.
 */
export async function GET(request: Request) {
  const url = new URL(AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH, request.url);
  return NextResponse.redirect(url, 302);
}
