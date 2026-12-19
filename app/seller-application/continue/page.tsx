import { redirect } from "next/navigation";
import {
  buildSellerApplicationLoginUrl,
  buildSellerApplyMarketingAbsoluteUrl,
} from "@/lib/growth-partner-signup/application-resume";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Sends authenticated applicants back to the public apply flow without entering the APP tenant shell. */
export default async function SellerApplicationContinuePage() {
  const locale = await getLocale();
  const supabase = await createClient();
  const user = await resolveGrowthPartnerSignupUser(supabase);

  if (!user) {
    redirect(buildSellerApplicationLoginUrl(locale));
  }

  redirect(buildSellerApplyMarketingAbsoluteUrl(locale));
}