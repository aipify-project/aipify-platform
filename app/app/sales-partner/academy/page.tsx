import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { CertifiedSalesPartnerTrainingClient } from "@/components/partners-portal/CertifiedSalesPartnerTrainingClient";
import { SellerAppDeniedNotice } from "@/components/app/sales-partner-commercial/SellerAppDeniedNotice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isAcademyProductTab } from "@/lib/certified-sales-partner/academy";
import {
  firstSellerAcademySearchParam,
  sanitizeSellerAcademyReturnTo,
  sellerAcademyLoginHref,
} from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import {
  buildCspAcademyHubLabels,
  buildCspExamLabels,
  buildCspLessonsLabels,
} from "@/lib/partners-portal/csp-workspace-labels";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  getCustomerAppDictionaryForSplits,
  getDictionary,
} from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

async function AcademyTemporarilyUnavailable() {
  const locale = await getLocale();
  const labels = await getSalesPartnerCommercialLabels(locale);
  return (
    <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
      <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
        <h1 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.entitlementTemporarilyUnavailableTitle}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.entitlementTemporarilyUnavailableBody}
        </p>
      </div>
    </div>
  );
}

/**
 * APP seller panel Academy — portal hub first; deep-link ?product= opens the course.
 * Tenant merchant Sales Partner learning stays on marketing; CSP sellers train here.
 */
export default async function SalesPartnerAcademyPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const rawProduct = firstSellerAcademySearchParam(params.product);
  const rawReturnTo = firstSellerAcademySearchParam(params.returnTo);
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });
  if (access.kind === "unauthorized") {
    redirect(sellerAcademyLoginHref({ product: rawProduct, returnTo: rawReturnTo }));
  }
  if (access.kind === "unavailable") {
    return <AcademyTemporarilyUnavailable />;
  }

  if (isMerchantSellerAccess(access)) {
    redirect("/app/academy");
  }
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=learning");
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
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["partnersPortal"]);
  const t = createTranslator(dict);
  const appDict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const tApp = createTranslator(appDict);
  const hubLabels = buildCspAcademyHubLabels(t);
  const askKompis = tApp("customerApp.portalStructure.knowledge.askCompanion");
  const initialProduct =
    rawProduct && (isAcademyProductTab(rawProduct) || /^[a-z0-9_]{2,32}$/.test(rawProduct))
      ? rawProduct
      : null;

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}>
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${hubLabels.heroTitle}`}
        />
      </div>
      <CertifiedSalesPartnerTrainingClient
        locale={locale}
        lessonsLabels={buildCspLessonsLabels(t)}
        examLabels={buildCspExamLabels(t)}
        hubLabels={hubLabels}
        initialProduct={initialProduct}
        returnTo={sanitizeSellerAcademyReturnTo(rawReturnTo)}
      />
    </div>
  );
}
