import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { SellerApplicationStatusPanel } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { buildSellerApplicationLabels } from "@/lib/sales-partner-commercial-product/seller-application-labels";
import { sellerApplicationPanelView } from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import {
  pendingSellerOperationalRouteLocked,
  sellerApplicationVisibleStatusKey,
} from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { shouldPreserveMerchantSalesPartnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import {
  resolveSalesPartnerAccessPrefer,
  SALES_PARTNER_SURFACE_COOKIE,
} from "@/lib/sales-partner-commercial-product/sales-partner-surface";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/**
 * Pending public applicants keep application status on operational seller URLs.
 * Direct links must not fall through to "No partner application" or a competing apply form.
 * Paid merchant-admin Sales Partner stays on the commercial owner surface.
 */
export default async function SalesPartnerPendingRouteTemplate({ children }: { children: ReactNode }) {
  const headerStore = await headers();
  const cookieStore = await cookies();
  const pathname = headerStore.get("x-pathname") ?? "/app/sales-partner";
  const search = headerStore.get("x-search") ?? "";
  const surfaceCookie = cookieStore.get(SALES_PARTNER_SURFACE_COOKIE)?.value ?? null;
  const access = await resolveCommercialPanelAccess({
    prefer: resolveSalesPartnerAccessPrefer({
      pathname,
      search,
      cookie: surfaceCookie,
    }),
    includeMembershipSummary: false,
  });
  if (
    shouldPreserveMerchantSalesPartnerSurface(access, {
      pathname,
      search,
      cookie: surfaceCookie,
    })
  ) {
    return children;
  }

  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) return children;
  const learner = await resolveAcademyLearnerAccess({
    supabase,
    authUserId: user.id,
  });
  if (learner.membershipOnly) {
    return children;
  }

  const profileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
  if (!profileRead.ok) {
    return children;
  }
  const profile = profileRead.profile;
  if (!pendingSellerOperationalRouteLocked(pathname, profile) || !profile) {
    return children;
  }

  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const statusKey = sellerApplicationVisibleStatusKey(profile.partnerStatus);
  const statusLabel = t(`customerApp.portalStructure.sellerApplication.statuses.${statusKey}`);

  return (
    <SellerApplicationStatusPanel
      labels={buildSellerApplicationLabels(t)}
      statusLabel={
        statusLabel.startsWith("customerApp.")
          ? t("customerApp.portalStructure.sellerApplication.statuses.pending")
          : statusLabel
      }
      locale={locale}
      {...sellerApplicationPanelView(profile)}
    />
  );
}
