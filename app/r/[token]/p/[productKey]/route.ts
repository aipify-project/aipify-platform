import { NextResponse } from "next/server";
import { remapReferralProductPath } from "@/lib/certified-sales-partner/public-referral-overview";
import {
  isMerchantReferralToken,
  resolvePublicMerchantReferralDestination,
} from "@/lib/sales-partner-commercial-product/public-merchant-referral";

/**
 * Compatible remap: `/r/{token}/p/{productKey}` → canonical `/p/{token}/{productKey}`.
 * Merchant 32-hex tokens redirect to the published HTTPS sales page after certification.
 * Fail-closed when destination unknown. No open redirect.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ token: string; productKey: string }> },
) {
  const { token, productKey } = await context.params;
  const url = new URL(request.url);
  if (isMerchantReferralToken(token)) {
    const destination = await resolvePublicMerchantReferralDestination({
      token,
      productKey,
    });
    if (!destination) {
      return NextResponse.redirect(
        new URL(`/r/${encodeURIComponent(token.trim().toLowerCase())}`, request.url),
      );
    }
    return NextResponse.redirect(destination);
  }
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
