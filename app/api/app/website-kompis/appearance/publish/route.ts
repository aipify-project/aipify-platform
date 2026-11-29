import { NextResponse } from "next/server";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  publishAppearanceFailClosed,
} from "@/lib/website-kompis-appearance/published-snapshot";
import { resolveWebsiteKompisAppearanceWriterGate } from "@/lib/website-kompis-appearance/activation-gate";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Publish appearance draft → published snapshot.
 * Fail-closed until PUBLISH_LIVE + SQL YES. Never invents published rows.
 * Feature owner: CUSTOMER APP. No public-chain mutation.
 */
export async function POST() {
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  if (!gate.writerLive || !WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE) {
    const closed = publishAppearanceFailClosed();
    return NextResponse.json(
      {
        ok: false,
        code: "publish_unavailable",
        reason: closed.reason,
        saved: false,
        bindsPublicWidgetRuntime: false,
      },
      { status: 503, headers: NO_STORE },
    );
  }

  // Live publish path reserved for post-YES activation — never fake success here.
  return NextResponse.json(
    {
      ok: false,
      code: "publish_unavailable",
      reason: "not_activated",
      saved: false,
      bindsPublicWidgetRuntime: false,
    },
    { status: 503, headers: NO_STORE },
  );
}
