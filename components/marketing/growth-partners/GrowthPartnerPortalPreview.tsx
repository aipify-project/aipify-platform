import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  portal: GrowthPartnersPageRedesignLabels["portalPreview"];
};

export default function GrowthPartnerPortalPreview({ portal }: Props) {
  if (!portal?.title) return null;

  return (
    <section aria-labelledby="gp-portal-title" className={`${PublicMarketingClasses.section} py-16 sm:py-20`}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="gp-portal-title" className={PublicMarketingClasses.sectionHeading}>
            {portal.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">
            {portal.subtitle}
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-2xl border border-aipify-border bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-aipify-border bg-[#F7F6F3] px-4 py-3 text-xs font-medium text-aipify-text-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
            <span className="ml-2">{portal.chromeLabel}</span>
          </div>
          <div className="grid gap-0 md:grid-cols-2">
            <div className="border-b border-aipify-border p-5 md:border-b-0 md:border-r">
              <h3 className="text-sm font-semibold text-aipify-text">{portal.leads.heading}</h3>
              <ul className="mt-4 space-y-3">
                {portal.leads.rows.map((row) => (
                  <li key={row.label} className="flex justify-between gap-3 text-sm">
                    <span className="text-aipify-text-secondary">{row.label}</span>
                    <span className="font-medium text-aipify-text">{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5">
              <h3 className="text-sm font-semibold text-aipify-text">{portal.resources.heading}</h3>
              <ul className="mt-4 space-y-2">
                {portal.resources.items.map((item) => (
                  <li key={item} className="text-sm text-aipify-text-secondary">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        {portal.illustrationCaption ? (
          <p className="mx-auto mt-4 max-w-3xl text-center text-xs text-aipify-text-muted">
            {portal.illustrationCaption}
          </p>
        ) : null}
      </div>
    </section>
  );
}
