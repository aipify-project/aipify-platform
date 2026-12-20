import { redirect } from "next/navigation";
import {
  buildSellerApplicationLoginUrl,
  buildSellerApplyMarketingAbsoluteUrl,
} from "@/lib/growth-partner-signup/application-resume";
import { withSellerJourneyLocale, SELLER_PANEL_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Existing applications resume seller status. New applicants return to the public apply flow. */
export default async function SellerApplicationContinuePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const params = await searchParams;
  const queryLang = params.lang?.trim().toLowerCase() ?? "";
  const locale = queryLang || (await getLocale());
  const supabase = await createClient();
  const user = await resolveGrowthPartnerSignupUser(supabase);

  if (!user) {
    redirect(buildSellerApplicationLoginUrl(locale));
  }

  const existing = await tryLoadPublicSellerCanonicalProfile(user.id);
  if (!existing.ok || existing.profile) {
    redirect(withSellerJourneyLocale(SELLER_PANEL_ROUTE, locale));
  }

  redirect(buildSellerApplyMarketingAbsoluteUrl(locale));
}