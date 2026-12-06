import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS, type AipifyIconId } from "@/lib/design/icons";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  journey: GrowthPartnersPageRedesignLabels["journey"];
};

const SECTION = "py-10 sm:py-12 lg:py-14";

const STEP_ICONS: AipifyIconId[] = [
  "nav.approvals",
  "comm.academy",
  "status.verified",
  "sales.revenue",
];

export default function GrowthPartnerJourney({ journey }: Props) {
  const steps = Array.isArray(journey?.steps) ? journey.steps.slice(0, 4) : [];

  return (
    <section id="how-it-works" aria-labelledby="gp-journey-title" className={`${SECTION} scroll-mt-28`}>
      <div className="w-full">
        <h2
          id="gp-journey-title"
          className="text-center text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
        >
          {journey.title}
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => {
            const iconId = (step.icon as AipifyIconId | undefined) || STEP_ICONS[index] || "status.success";
            const icon = AIPIFY_ICONS[iconId] ?? AIPIFY_ICONS["status.success"];
            return (
              <article
                key={step.title}
                className="flex h-full flex-col items-center rounded-2xl border border-aipify-border bg-white p-5 text-center shadow-sm"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0EAFE] text-sm font-bold text-[#7C3AED]">
                  {index + 1}
                </span>
                <span className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                  <AipifyIcon icon={icon} size={24} />
                </span>
                <h3 className="mt-4 text-base font-semibold text-aipify-text">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-aipify-text-secondary">{step.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
