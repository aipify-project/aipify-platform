import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import GrowthPartnerCommissionCalculator from "./GrowthPartnerCommissionCalculator";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  commission: GrowthPartnersPageRedesignLabels["commission"];
  locale: string;
  currency: string;
};

const CHECK = AIPIFY_ICONS["status.success"];
const SECTION = "py-10 sm:py-12 lg:py-14";

export default function GrowthPartnerCommissionSection({ commission, locale, currency }: Props) {
  const rules = Array.isArray(commission.rules) ? commission.rules : [];

  return (
    <section aria-labelledby="gp-commission-title" className={SECTION}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="gp-commission-title"
            className="text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
          >
            {commission.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">
            {commission.intro}
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="rounded-2xl border border-aipify-border bg-white p-5 shadow-sm sm:p-6">
            <h3 className="text-lg font-semibold text-aipify-text">{commission.rulesTitle}</h3>
            {rules.length > 0 ? (
              <ul className="mt-5 space-y-3">
                {rules.map((rule) => (
                  <li key={rule} className="flex gap-3 text-sm leading-relaxed text-aipify-text-secondary sm:text-base">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-emerald-50 text-emerald-700">
                      <AipifyIcon icon={CHECK} size={16} />
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {commission.lifecycleStages?.length ? (
              <div className="mt-6 border-t border-aipify-border pt-5">
                <h4 className="text-sm font-semibold text-aipify-text">{commission.lifecycleTitle}</h4>
                <ol className="mt-3 space-y-2">
                  {commission.lifecycleStages.map((stage, index) => (
                    <li key={stage} className="flex items-start gap-3 text-sm text-aipify-text-secondary">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0EAFE] text-xs font-bold text-[#7C3AED]">
                        {index + 1}
                      </span>
                      <span>{stage}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
            <p className="mt-5 text-xs leading-relaxed text-aipify-text-muted">{commission.disclaimer}</p>
          </div>

          {commission.calculator ? (
            <GrowthPartnerCommissionCalculator
              calculator={commission.calculator}
              locale={locale}
              currency={currency}
              invalidLabel={commission.calculator.invalid ?? commission.calculator.computeHint}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
