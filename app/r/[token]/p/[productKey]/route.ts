import { NextResponse } from "next/server";
import { remapReferralProductPath } from "@/lib/certified-sales-partner/public-referral-overview";

/**
 * Compatible remap: `/r/{token}/p/{productKey}` → canonical `/p/{token}/{productKey}`.
 * Preserves channel / variant / interval query. Fail-closed when destination unknown.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ token: string; productKey: string }> },
) {
  const { token, productKey } = await context.params;
  const url = new URL(request.url);
  const remapped = remapReferralProductPath({
    token,
    productKey,
    searchParams: url.searchParams,
  });
  if (!remapped) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.redirect(new URL(remapped, request.url));
}
