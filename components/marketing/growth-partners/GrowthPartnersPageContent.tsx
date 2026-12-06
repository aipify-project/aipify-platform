import GrowthPartnerBenefitsSection from "./GrowthPartnerBenefitsSection";
import GrowthPartnerCommissionSection from "./GrowthPartnerCommissionSection";
import GrowthPartnerFaqAccordion from "./GrowthPartnerFaqAccordion";
import GrowthPartnerFinalCta from "./GrowthPartnerFinalCta";
import GrowthPartnerHeroWithForm from "./GrowthPartnerHeroWithForm";
import GrowthPartnerJourney from "./GrowthPartnerJourney";
import GrowthPartnerPortalPreview from "./GrowthPartnerPortalPreview";
import GrowthPartnerProductsSection from "./GrowthPartnerProductsSection";
import GrowthPartnerRequirementsSection from "./GrowthPartnerRequirementsSection";
import NormalizeApplyHash from "./NormalizeApplyHash";
import type { GrowthPartnersPageContentProps } from "./types";

export type { GrowthPartnersPageRedesignLabels as GrowthPartnersPageLabels } from "./types";

type Props = GrowthPartnersPageContentProps & {
  locale: string;
};

export default function GrowthPartnersPageContent({
  labels,
  verificationLabels,
  locale,
}: Props) {
  return (
    <div className="text-[#1f2235]">
      <NormalizeApplyHash />
      <GrowthPartnerHeroWithForm labels={labels} verificationLabels={verificationLabels} />
      <div className="pb-2">
        <GrowthPartnerBenefitsSection benefits={labels.benefits} />
        <GrowthPartnerProductsSection products={labels.products} />
        <GrowthPartnerJourney journey={labels.journey} />
        <GrowthPartnerCommissionSection commission={labels.commission} locale={locale} />
        <GrowthPartnerPortalPreview portal={labels.portalPreview} />
        <GrowthPartnerRequirementsSection
          requirements={labels.requirements}
          support={labels.support}
          distinctFromSalesPartner={labels.distinctFromSalesPartner}
        />
        <GrowthPartnerFaqAccordion faq={labels.faq} />
        <GrowthPartnerFinalCta finalCta={labels.finalCta} />
        {labels.footerNote ? (
          <p className="pb-2 pt-4 text-center text-sm font-semibold tracking-wide text-[#7C3AED]">
            {labels.footerNote}
          </p>
        ) : null}
      </div>
    </div>
  );
}
