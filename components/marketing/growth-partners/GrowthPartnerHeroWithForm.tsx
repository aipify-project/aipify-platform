import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import GrowthPartnerApplicationForm from "./GrowthPartnerApplicationForm";
import type { GrowthPartnersPageContentProps } from "./types";
import type { HumanVerificationLabels } from "@/lib/system-notice/types";

type Props = GrowthPartnersPageContentProps & {
  verificationLabels: HumanVerificationLabels;
};

const CHECK = AIPIFY_ICONS["status.success"];

export default function GrowthPartnerHeroWithForm({ labels, verificationLabels }: Props) {
  const { hero, form } = labels;

  return (
    <section id="apply" className="relative scroll-mt-24">
      <div className="relative w-full py-10 sm:py-14">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          <div className="relative z-[1] min-w-0">
            <span className={PublicMarketingClasses.eyebrow}>{hero.eyebrow}</span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#1f2235] sm:text-5xl sm:leading-[1.05]">
              {hero.headline}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#687086] sm:text-lg">{hero.copy}</p>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">
              <AipifyIcon icon={CHECK} size={16} />
              <span>{hero.freeBadge}</span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#687086] sm:text-base">{hero.supportingLine}</p>

            <ul className="mt-8 space-y-3">
              {hero.keyPoints.slice(0, 3).map((point) => (
                <li key={point.text} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <AipifyIcon icon={CHECK} size={16} />
                  </span>
                  <span className="text-base leading-relaxed text-[#4a5163]">{point.text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#seller-application-form"
                className="kompis-web-sales-primary"
                {...marketingDataAttr("cta_click", "seller_recruitment_hero_apply")}
              >
                {hero.primaryCta}
              </a>
              <a
                href="#how-it-works"
                className="kompis-web-sales-secondary"
                {...marketingDataAttr("cta_click", "seller_recruitment_hero_how")}
              >
                {hero.secondaryCta}
              </a>
            </div>
          </div>

          <div className="relative z-[1] min-w-0 w-full">
            <GrowthPartnerApplicationForm
              labels={form}
              verificationLabels={verificationLabels}
              id="seller-application-form"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
