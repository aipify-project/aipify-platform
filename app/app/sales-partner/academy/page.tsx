import { redirect } from "next/navigation";
import { CertifiedSalesPartnerTrainingClient } from "@/components/partners-portal/CertifiedSalesPartnerTrainingClient";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  buildCspExamLabels,
  buildCspLessonsLabels,
} from "@/lib/partners-portal/csp-workspace-labels";
import { buildAcademyExperience } from "@/lib/partners-portal/sales-experience-content";
import { shouldUseTenantCommercialOwnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * APP seller panel Academy — same shared training/exam surface as partners portal.
 * Tenant merchant Sales Partner learning stays on marketing; CSP sellers train here.
 */
export default async function SalesPartnerAcademyPage() {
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
  const hub = "partnersPortal.certifiedSalesPartner.academyHub";

  return (
    <div className="mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-6">
      <CertifiedSalesPartnerTrainingClient
        locale={locale}
        lessonsLabels={buildCspLessonsLabels(t)}
        examLabels={buildCspExamLabels(t)}
        hubLabels={{
          productTabsLabel: t(`${hub}.productTabsLabel`),
          kompisWeb: t(`${hub}.kompisWeb`),
          kompisBedrift: t(`${hub}.kompisBedrift`),
          salesPartner: t(`${hub}.salesPartner`),
          officialCertification: t(`${hub}.officialCertification`),
          practiceMode: t(`${hub}.practiceMode`),
        }}
        learning={buildAcademyExperience(t)}
      />
    </div>
  );
}
