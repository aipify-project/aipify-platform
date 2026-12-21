import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { resolvePersonalSellerJourney } from "@/lib/app/personal-seller-journey";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { AppLayoutClasses } from "@/lib/design/app-layout";

/** Approved or certified personal sellers keep native APP hosts when commercial access is unread. */
export async function hasApprovedPersonalSellerHost(): Promise<boolean> {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) return false;
  const profile = (await tryLoadPublicSellerCanonicalProfile(user.id)).profile;
  const journey = resolvePersonalSellerJourney(profile);
  return journey.stage === "approved_training" || journey.stage === "certified";
}

export async function renderSellerPageUnavailable() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  return (
    <div className={`${AppLayoutClasses.pageWidth} px-4 py-10 sm:px-6 lg:px-8`}>
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {t("customerApp.salesPartnerCommercial.approvedSeller.pageUnavailable")}
      </p>
      <a
        href="/app/sales-partner"
        className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
      >
        {t("customerApp.salesPartnerCommercial.approvedSeller.overviewTitle")}
      </a>
    </div>
  );
}
