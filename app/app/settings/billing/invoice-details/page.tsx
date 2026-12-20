import { redirect } from "next/navigation";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { SELLER_PAYOUT_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";
import {
  publicSellerRegistryCancelled,
  tryLoadPublicSellerCanonicalProfile,
} from "@/lib/platform/public-seller-canonical-csp";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";

export const dynamic = "force-dynamic";

/**
 * Legacy invoice-details path.
 * Dual-role customers with an active workspace keep Account Center invoices.
 * Seller applicants without a paid workspace resume commission payout setup.
 */
export default async function LegacyInvoiceDetailsRedirect() {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (user) {
    const [profile, org] = await Promise.all([
      tryLoadPublicSellerCanonicalProfile(user.id).then((read) => read.profile),
      getRequestAppOrganizationContext(),
    ]);
    if (
      profile &&
      (org.context.state !== "ready" || publicSellerRegistryCancelled(profile))
    ) {
      redirect(SELLER_PAYOUT_ROUTE);
    }
  }
  redirect(FOUNDATION_NAV_BINDINGS.accountInvoices);
}
