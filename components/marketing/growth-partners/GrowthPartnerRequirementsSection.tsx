import Link from "next/link";
import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  requirements: GrowthPartnersPageRedesignLabels["requirements"];
  support: GrowthPartnersPageRedesignLabels["support"];
  distinctFromSalesPartner: string;
};

export default function GrowthPartnerRequirementsSection({
  requirements,
  support,
  distinctFromSalesPartner,
}: Props) {
  return (
    <section aria-labelledby="gp-requirements-title" className={`${PublicMarketingClasses.section} py-16 sm:py-20`}>
      <div className="w-full">
        <h2 id="gp-requirements-title" className={`text-center ${PublicMarketingClasses.sectionHeading}`}>
          {requirements.title}
        </h2>
        <p className="mx-auto mt-4 max-w-3xl text-center text-base leading-relaxed text-aipify-text-secondary">
          {requirements.copy}
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {requirements.cards.map((card) => (
            <article
              key={card.title}
              className="rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
            >
              <h3 className="text-base font-semibold text-aipify-text">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-aipify-text-secondary">{card.body}</p>
            </article>
          ))}
        </div>

        <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-aipify-border bg-white p-6 text-center shadow-sm">
          <h3 className="text-lg font-semibold text-aipify-text">{support.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-aipify-text-secondary sm:text-base">
            {support.body}
          </p>
          <Link
            href={support.href || "/contact/support"}
            className="kompis-web-sales-secondary mt-5 inline-flex"
            {...marketingDataAttr("cta_click", "seller_recruitment_support")}
          >
            {support.cta}
          </Link>
          <p className="mt-5 text-xs leading-relaxed text-aipify-text-muted">{distinctFromSalesPartner}</p>
        </div>
      </div>
    </section>
  );
}
