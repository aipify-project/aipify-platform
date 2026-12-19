import { NextResponse } from "next/server";
import { parsePublishedGrowthCards } from "@/lib/app-growth/published-content";
import { resolveCountryGuidance } from "@/lib/app-growth/country-guidance";
import { resolveAppGrowthSellerState } from "@/lib/app-growth/seller-state";
import { parseEstablishmentCountryMetadata } from "@/lib/app/company-guidance/metadata";
import { loadGrowthPartnerOperationsCenter } from "@/lib/growth-partner-operations-center/load-center";
import { parseGrowthPartnerOperationsCenter } from "@/lib/growth-partner-operations-center/parse";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const locale = await getLocale();
  const {
    data: { user: freshUser },
  } = await supabase.auth.getUser();
  const country = parseEstablishmentCountryMetadata(freshUser?.user_metadata ?? user.user_metadata);

  const [{ data, error }, sellerCenter] = await Promise.all([
    supabase.rpc("list_published_app_growth_recommendations", {
      p_locale: locale,
      p_country: country,
    }),
    loadGrowthPartnerOperationsCenter(supabase),
  ]);

  const missing =
    Boolean(error) &&
    /function .*list_published_app_growth_recommendations|does not exist|schema cache/i.test(
      error?.message ?? "",
    );

  const published = missing || error ? [] : parsePublishedGrowthCards(data, { locale, country });
  const seller = sellerCenter.ok ? parseGrowthPartnerOperationsCenter(sellerCenter.data) : null;

  return NextResponse.json(
    {
      ok: true,
      source: published.length > 0 ? "platform_published" : "canonical_guidance",
      published,
      seller_state: resolveAppGrowthSellerState({
        found: seller?.found === true,
        partnerStatus: seller?.partnerStatus,
        certificationStatus: seller?.certificationStatus,
      }),
      country: resolveCountryGuidance(country),
      publish_available: !missing,
    },
    { headers: NO_STORE },
  );
}
