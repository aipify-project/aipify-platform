import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  journey: GrowthPartnersPageRedesignLabels["journey"];
};

export default function GrowthPartnerJourney({ journey }: Props) {
  const steps = Array.isArray(journey?.steps) ? journey.steps.slice(0, 4) : [];

  return (
    <section
      id="how-it-works"
      aria-labelledby="gp-journey-title"
      className={`${PublicMarketingClasses.section} scroll-mt-24`}
    >
      <div className="w-full">
        <h2 id="gp-journey-title" className={`text-center ${PublicMarketingClasses.sectionHeading}`}>
          {journey.title}
        </h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <article
              key={step.title}
              className="flex h-full flex-col rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0EAFE] text-sm font-bold text-[#7C3AED]">
                {index + 1}
              </span>
              <h3 className="mt-4 text-base font-semibold text-aipify-text">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-aipify-text-secondary">{step.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
