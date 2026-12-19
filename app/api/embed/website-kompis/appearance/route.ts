import { NextResponse } from "next/server";
import { fetchPublicAppearanceThemeForEmbed } from "@/lib/website-kompis-appearance/public-appearance-server";

/**
 * Public embed appearance (theme_core_v1 allowlist).
 * Outside Website Kompis Public Chain freeze — consumed by WebsiteKompisEmbedWidget.
 * Cache isolated per installId+domain; no draft/private fields.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const installId = url.searchParams.get("installId");
  const domain = url.searchParams.get("domain");

  const result = await fetchPublicAppearanceThemeForEmbed({
    installId,
    domain,
    requestHost: url.hostname,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason },
      {
        status: result.reason === "not_available" ? 404 : 200,
        headers: {
          "Cache-Control": "private, no-store",
        },
      },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      kind: result.kind,
      schemaVersion: result.dto.schemaVersion,
      contractVersion: result.dto.contractVersion,
      themeId: result.dto.themeId,
      themeTokens: result.dto.themeTokens,
      accentToken: result.dto.accentToken,
      welcomeMessage: result.dto.welcomeMessage,
      showBranding: result.dto.showBranding,
      visitorBound: result.dto.visitorBound,
    },
    {
      headers: {
        // Per-install isolation: short TTL; vary on selectors.
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        Vary: "Accept-Encoding",
      },
    },
  );
}
