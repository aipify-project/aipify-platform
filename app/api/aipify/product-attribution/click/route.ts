import { NextResponse } from "next/server";
import {
  AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED,
  buildProductOfAipifyUrl,
  isAllowlistedAttributionChannel,
  isAllowlistedAttributionModule,
  isAllowlistedAttributionPlacement,
} from "@/lib/aipify-product-attribution";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * First-party attribution click — always redirects to fixed aipify.ai destination.
 * Persistence/analytics stay fail-closed until separate YES.
 * Never accepts arbitrary redirect targets.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const moduleKey = url.searchParams.get("module") ?? "";
  const channel = url.searchParams.get("channel") ?? "";
  const placement = url.searchParams.get("placement") ?? "";
  const content = url.searchParams.get("content") ?? "";

  if (
    !isAllowlistedAttributionModule(moduleKey) ||
    !isAllowlistedAttributionChannel(channel) ||
    !isAllowlistedAttributionPlacement(placement)
  ) {
    return NextResponse.redirect("https://aipify.ai/", 302);
  }

  const built = buildProductOfAipifyUrl({
    module: moduleKey,
    channel,
    placement,
    contentKey: content,
  });
  const destination = built.ok ? built.href : "https://aipify.ai/";

  // Aggregate persistence intentionally not live — click still works.
  void AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED;

  return NextResponse.redirect(destination, {
    status: 302,
    headers: NO_STORE,
  });
}
