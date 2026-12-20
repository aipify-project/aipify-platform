import { redirect } from "next/navigation";
import { CertifiedSalesPartnerCertificationsPanel } from "@/components/partners-portal/CertifiedSalesPartnerPortalPanels";
import { SellerAppDeniedNotice } from "@/components/app/sales-partner-commercial/SellerAppDeniedNotice";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { listCallerAcademyCertificates } from "@/lib/certified-sales-partner/academy/caller-certificate";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { buildCspCertificationsLabels } from "@/lib/partners-portal/csp-workspace-labels";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

export default async function SalesPartnerCertificatesPage() {
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/certificates");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  const learner = user
    ? await resolveAcademyLearnerAccess({ supabase, authUserId: user.id })
    : { allowed: false, membershipOnly: false };
  if (learner.allowed && learner.membershipOnly) {
    redirect("/app/academy");
  }
  if (!learner.allowed) {
    const listed = user
      ? await listCallerAcademyCertificates({ supabase, authUserId: user.id })
      : { certificates: [] };
    if (listed.certificates.length === 0) {
      if (access.kind === "denied") {
        const commercialDenied = access.entitlementState === "UNLICENSED";
        return (
          <SellerAppDeniedNotice
            status={commercialDenied ? "commercial_license_required" : "csp_partner_required"}
          />
        );
      }
      redirect("/app/sales-partner");
    }
  }

  const locale = await getLocale();
  const dict = await getDictionary(locale, ["partnersPortal"]);
  const t = createTranslator(dict);
  return (
    <CertifiedSalesPartnerCertificationsPanel
      labels={buildCspCertificationsLabels(t)}
      locale={locale}
    />
  );
}
