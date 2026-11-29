import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { getProductOfAipifyAnalyticsOverview } from "@/lib/aipify-product-attribution/platform-analytics";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Product of Aipify analytics overview — platform privileged only.
 * Honest unavailable until persistence YES. Never fabricates zero metrics as success.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const overview = getProductOfAipifyAnalyticsOverview();
    return NextResponse.json(
      {
        found: overview.available,
        overview,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return NextResponse.json({ error: "product_attribution_analytics_failed" }, { status: 500 });
  }
}
