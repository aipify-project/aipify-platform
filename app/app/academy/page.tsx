import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AcademyDashboardPanel } from "@/components/app/academy";
import { MerchantSellerWorkspaceNavLoader } from "@/components/app/sales-partner-commercial/MerchantSellerWorkspaceNavLoader";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { SELLER_ACADEMY_HUB_ROUTE } from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";

export default async function AcademyPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "aipifyAcademy", [
    "dashboard",
    "academy",
  ]);
  const t = createTranslator(dict);
  const p = "customerApp.aipifyAcademy";
  const studio = "customerApp.academyStudio";
  const [{ context }, access] = await Promise.all([
    getRequestAppOrganizationContext(),
    resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    }),
  ]);
  const sellerOnly =
    access.kind === "allowed" &&
    (access.source === "tenant_seller" ||
      access.source === "csp" ||
      access.source === "growth");
  if (access.kind === "allowed" && (access.source === "csp" || access.source === "growth")) {
    redirect(SELLER_ACADEMY_HUB_ROUTE);
  }
  if (access.kind === "denied" || access.kind === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (user) {
      const learner = await resolveAcademyLearnerAccess({ supabase, authUserId: user.id });
      if (learner.allowed && !learner.membershipOnly) {
        redirect(SELLER_ACADEMY_HUB_ROUTE);
      }
    }
  }
  const showStudio = context.state === "ready" && !sellerOnly;

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      {access.kind === "allowed" && access.source === "tenant_seller" ? (
        <MerchantSellerWorkspaceNavLoader />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t(`${p}.title`)}</h1>
          <p className="mt-2 text-gray-600">{t(`${p}.subtitle`)}</p>
        </div>
        {showStudio ? (
          <Link
            href="/app/academy/studio"
            className="inline-flex h-10 items-center rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white hover:bg-[#6D28D9]"
          >
            {t(`${studio}.title`)}
          </Link>
        ) : null}
      </div>
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <AcademyDashboardPanel
          labels={{
            loading: t(`${p}.loading`),
            loadError: t(`${p}.loadError`),
            retry: t(`${p}.retry`),
            unavailable: t(`${p}.unavailable`),
            tabOverview: t(`${p}.tabOverview`),
            tabCatalog: t(`${p}.tabCatalog`),
            tabMine: t(`${p}.tabMine`),
            tabCertificates: t(`${p}.tabCertificates`),
            tabEvents: t(`${p}.tabEvents`),
            overviewTitle: t(`${p}.overviewTitle`),
            overviewBody: t(`${p}.overviewBody`),
            continueLearning: t(`${p}.continueLearning`),
            continueCourse: t(`${p}.continueCourse`),
            getStarted: t(`${p}.getStarted`),
            askKompis: t(`${p}.askKompis`),
            kompisPrompt: t(`${p}.kompisPrompt`),
            coursesCompleted: t(`${p}.coursesCompleted`),
            coursesInProgress: t(`${p}.coursesInProgress`),
            digitalBadges: t(`${p}.digitalBadges`),
            categories: t(`${p}.categories`),
            recommendations: t(`${p}.recommendations`),
            recentBriefings: t(`${p}.recentBriefings`),
            generateBriefing: t(`${p}.generateBriefing`),
            briefingFailed: t(`${p}.briefingFailed`),
            searchPlaceholder: t(`${p}.searchPlaceholder`),
            filterAll: t(`${p}.filterAll`),
            catalogEmptyTitle: t(`${p}.catalogEmptyTitle`),
            catalogEmptyBody: t(`${p}.catalogEmptyBody`),
            issuerAipify: t(`${p}.issuerAipify`),
            minutes: t(`${p}.minutes`),
            startCourse: t(`${p}.startCourse`),
            reviewCourse: t(`${p}.reviewCourse`),
            enrollFailed: t(`${p}.enrollFailed`),
            enrollSuccess: t(`${p}.enrollSuccess`),
            mineEmptyTitle: t(`${p}.mineEmptyTitle`),
            mineEmptyBody: t(`${p}.mineEmptyBody`),
            certificatesEmptyTitle: t(`${p}.certificatesEmptyTitle`),
            certificatesEmptyBody: t(`${p}.certificatesEmptyBody`),
            completionBadge: t(`${p}.completionBadge`),
            openSellerAcademy: t(`${p}.openSellerAcademy`),
            upcomingEvents: t(`${p}.upcomingEvents`),
            eventsEmpty: t(`${p}.eventsEmpty`),
            resourceLibrary: t(`${p}.resourceLibrary`),
            resourcesEmpty: t(`${p}.resourcesEmpty`),
            statusCompleted: t(`${p}.statusCompleted`),
            statusInProgress: t(`${p}.statusInProgress`),
            statusEnrolled: t(`${p}.statusEnrolled`),
            statusNotStarted: t(`${p}.statusNotStarted`),
          }}
        />
      </Suspense>
    </div>
  );
}
