import KompisWebSalesFinalPromo from "@/components/marketing/kompis-web-sales/KompisWebSalesFinalPromo";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  finalCta: GrowthPartnersPageRedesignLabels["finalCta"];
  contactHref: string;
};

/**
 * Seller recruitment final band — reuses the shared premium gradient promo
 * (Kompis illustration). Does not redesign the shared component; growth-partners
 * only. Apply + contact CTAs preserved.
 */
export default function GrowthPartnerFinalCta({ finalCta, contactHref }: Props) {
  const slogan =
    typeof finalCta.brandSignature === "string" && finalCta.brandSignature.trim()
      ? finalCta.brandSignature.trim()
      : "Aipify works for you.";

  return (
    <div className="mt-2">
      <KompisWebSalesFinalPromo
        labels={{
          title: finalCta.title,
          subtitle: finalCta.subtitle,
          primary: finalCta.primary,
          secondary: finalCta.secondary,
        }}
        primaryHref="#seller-application-form"
        secondaryHref={contactHref}
        analyticsPrefix="seller_recruitment_final"
      />
      <p className="pb-2 pt-3 text-center text-sm font-semibold tracking-wide text-[#7C3AED]">
        {slogan}
      </p>
    </div>
  );
}
