import { redirect } from "next/navigation";
import { CertifiedSalesPartnerTrainingClient } from "@/components/partners-portal/CertifiedSalesPartnerTrainingClient";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isAcademyProductTab } from "@/lib/certified-sales-partner/academy";
import {
  buildCspAcademyHubLabels,
  buildCspExamLabels,
  buildCspLessonsLabels,
} from "@/lib/partners-portal/csp-workspace-labels";
import { buildAcademyExperience } from "@/lib/partners-portal/sales-experience-content";
import { shouldUseTenantCommercialOwnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * APP seller panel Academy — portal hub first; deep-link ?product= opens the course.
 * Tenant merchant Sales Partner learning stays on marketing; CSP sellers train here.
 */
export default async function SalesPartnerAcademyPage({ searchParams }: PageProps) {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/academy");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=learning");
  }

  const locale = await getLocale();
  const dict = await getDictionary(locale, ["partnersPortal"]);
  const t = createTranslator(dict);
  const params = (await searchParams) ?? {};
  const rawProduct = typeof params.product === "string" ? params.product : null;
  const initialProduct = rawProduct && isAcademyProductTab(rawProduct) ? rawProduct : null;

  return (
    <div className="mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-6 lg:px-8">
      <CertifiedSalesPartnerTrainingClient
        locale={locale}
        lessonsLabels={buildCspLessonsLabels(t)}
        examLabels={buildCspExamLabels(t)}
        hubLabels={buildCspAcademyHubLabels(t)}
        learning={buildAcademyExperience(t)}
        initialProduct={initialProduct}
      />
    </div>
  );
}
