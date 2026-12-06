import Image from "next/image";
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
const HERO_VISUAL = "/website-kompis/dashboard/kompis_mascot_idea_facing_in.png";

export default function GrowthPartnerHeroWithForm({ labels, verificationLabels }: Props) {
  const { hero, form } = labels;
  const keyPoints = Array.isArray(hero.keyPoints) ? hero.keyPoints.slice(0, 6) : [];

  return (
    <section id="apply" className="relative scroll-mt-28">
      <div className="relative w-full py-8 sm:py-10 lg:py-12">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 xl:gap-12">
          <div className="relative z-[1] min-w-0">
            <span className={PublicMarketingClasses.eyebrow}>{hero.eyebrow}</span>
            <h1 className="mt-4 text-[2rem] font-bold tracking-tight text-[#1f2235] sm:text-5xl sm:leading-[1.05]">
              {hero.headline}
            </h1>
            {hero.secondaryHeadline ? (
              <p className="mt-3 text-xl font-semibold tracking-tight text-[#4a5163] sm:text-2xl">
                {hero.secondaryHeadline}
              </p>
            ) : null}
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#687086] sm:text-lg">
              {hero.copy}
            </p>

            <ul className="mt-7 space-y-3">
              {keyPoints.map((point) => (
                <li key={point.text} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-emerald-50 text-emerald-700">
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

            {hero.brandSignature ? (
              <p className="mt-6 text-sm font-semibold tracking-wide text-[#7C3AED]">
                {hero.brandSignature}
              </p>
            ) : null}

            <div className="pointer-events-none mt-8 hidden max-w-[220px] select-none opacity-90 sm:block lg:mt-10">
              <Image
                src={HERO_VISUAL}
                alt=""
                width={220}
                height={220}
                className="h-auto w-full"
                priority={false}
              />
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
