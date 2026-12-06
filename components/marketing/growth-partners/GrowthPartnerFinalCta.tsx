import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  finalCta: GrowthPartnersPageRedesignLabels["finalCta"];
};

export default function GrowthPartnerFinalCta({ finalCta }: Props) {
  return (
    <section className="py-10 sm:py-14" aria-labelledby="seller-final-cta">
      <div className="w-full">
        <div className="rounded-3xl bg-[#7C3AED] px-8 py-12 text-center text-white sm:px-12">
          <h2 id="seller-final-cta" className="text-2xl font-bold tracking-tight sm:text-3xl">
            {finalCta.title}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
            {finalCta.subtitle}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#apply"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-white px-7 py-3 text-base font-semibold text-[#7C3AED] shadow-sm hover:bg-violet-50 sm:w-auto"
              {...marketingDataAttr("cta_click", "seller_recruitment_final_apply")}
            >
              {finalCta.primary}
            </a>
            <a
              href="/contact/support"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-white/40 px-7 py-3 text-base font-semibold text-white hover:bg-white/10 sm:w-auto"
              {...marketingDataAttr("cta_click", "seller_recruitment_final_support")}
            >
              {finalCta.secondary}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
