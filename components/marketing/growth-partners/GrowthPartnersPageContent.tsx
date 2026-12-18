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
  currency: string;
};

export default function GrowthPartnersPageContent({
  labels,
  verificationLabels,
  locale,
  currency,
}: Props) {
  const contactHref = `/contact/support?lang=${encodeURIComponent(locale)}`;
  return (
    <div className="text-[#1f2235]">
      <NormalizeApplyHash />
      <GrowthPartnerHeroWithForm labels={labels} verificationLabels={verificationLabels} locale={locale} />
      <div className="pb-0">
        <GrowthPartnerBenefitsSection benefits={labels.benefits} />
        <GrowthPartnerProductsSection products={labels.products} locale={locale} />
        <GrowthPartnerJourney journey={labels.journey} />
        <GrowthPartnerCommissionSection
          commission={labels.commission}
          locale={locale}
          currency={currency}
        />
        <GrowthPartnerPortalPreview portal={labels.portalPreview} />
        <GrowthPartnerRequirementsSection
          requirements={labels.requirements}
          support={labels.support}
          distinctFromSalesPartner={labels.distinctFromSalesPartner}
          contactHref={contactHref}
        />
        <GrowthPartnerFaqAccordion faq={labels.faq} />
        <GrowthPartnerFinalCta finalCta={labels.finalCta} contactHref={contactHref} />
      </div>
    </div>
  );
}
