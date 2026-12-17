import { CertifiedSalesPartnerTrainingClient } from "@/components/partners-portal/CertifiedSalesPartnerTrainingClient";
import { CertifiedSalesPartnerWorkspacePanel } from "@/components/partners-portal/CertifiedSalesPartnerWorkspacePanel";
import { isAcademyProductTab } from "@/lib/certified-sales-partner/academy";
import {
  buildCspAcademyHubLabels,
  buildCspExamLabels,
  buildCspLessonsLabels,
  buildCspWorkspaceLabels,
} from "@/lib/partners-portal/csp-workspace-labels";
import { buildAcademyExperience } from "@/lib/partners-portal/sales-experience-content";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PartnersAcademyTrainingPage({ searchParams }: PageProps) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["partnersPortal"]);
  const t = createTranslator(dict);
  const labels = buildCspWorkspaceLabels(
    t,
    "partnersPortal.certifiedSalesPartner.pages.academy.title",
    "partnersPortal.certifiedSalesPartner.pages.academy.subtitle",
  );
  const params = (await searchParams) ?? {};
  const rawProduct = typeof params.product === "string" ? params.product : null;
  const initialProduct = rawProduct && isAcademyProductTab(rawProduct) ? rawProduct : null;
  return (
    <CertifiedSalesPartnerWorkspacePanel labels={labels}>
      <CertifiedSalesPartnerTrainingClient
        locale={locale}
        lessonsLabels={buildCspLessonsLabels(t)}
        examLabels={buildCspExamLabels(t)}
        hubLabels={buildCspAcademyHubLabels(t)}
        learning={buildAcademyExperience(t)}
        initialProduct={initialProduct}
      />
    </CertifiedSalesPartnerWorkspacePanel>
  );
}
