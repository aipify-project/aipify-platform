import { redirect } from "next/navigation";
import {
  buildSellerApplicationLoginUrl,
  buildSellerApplyMarketingAbsoluteUrl,
} from "@/lib/growth-partner-signup/application-resume";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Sends authenticated applicants back to the public apply flow without entering the APP tenant shell. */
export default async function SellerApplicationContinuePage() {
  const locale = await getLocale();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(buildSellerApplicationLoginUrl(locale));
  }

  redirect(buildSellerApplyMarketingAbsoluteUrl(locale));
}