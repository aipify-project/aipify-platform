import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import GrowthPartnerCommissionCalculator from "./GrowthPartnerCommissionCalculator";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  commission: GrowthPartnersPageRedesignLabels["commission"];
  locale: string;
};

const CHECK = AIPIFY_ICONS["status.success"];

export default function GrowthPartnerCommissionSection({ commission, locale }: Props) {
  const rules = Array.isArray(commission.rules) ? commission.rules : [];

  return (
    <section aria-labelledby="gp-commission-title" className={PublicMarketingClasses.section}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="gp-commission-title" className={PublicMarketingClasses.sectionHeading}>
            {commission.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">
            {commission.intro}
          </p>
        </div>

        {rules.length > 0 ? (
          <ul className="mx-auto mt-10 grid max-w-4xl gap-3">
            {rules.map((rule) => (
              <li
                key={rule}
                className="flex gap-3 rounded-xl border border-aipify-border bg-white p-4 text-sm leading-relaxed text-aipify-text-secondary shadow-sm sm:text-base"
              >
                <span className="mt-0.5 text-emerald-600">
                  <AipifyIcon icon={CHECK} size={16} />
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div>
            <h3 className="text-lg font-semibold text-aipify-text">{commission.lifecycleTitle}</h3>
            <ol className="mt-6 space-y-3">
              {commission.lifecycleStages.map((stage, index) => (
                <li
                  key={stage}
                  className="flex items-center gap-3 rounded-xl border border-aipify-border bg-white p-4 shadow-sm"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0EAFE] text-xs font-bold text-[#7C3AED]">
                    {index + 1}
                  </span>
                  <span className="text-sm text-aipify-text-secondary sm:text-base">{stage}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-aipify-text-muted">{commission.disclaimer}</p>
          </div>

          {commission.calculator ? (
            <GrowthPartnerCommissionCalculator calculator={commission.calculator} locale={locale} />
          ) : null}
        </div>
      </div>
    </section>
  );
}
