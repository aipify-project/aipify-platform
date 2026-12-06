import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  finalCta: GrowthPartnersPageRedesignLabels["finalCta"];
};

const SECTION = "py-10 sm:py-12 lg:py-14";

export default function GrowthPartnerFinalCta({ finalCta }: Props) {
  return (
    <section className={SECTION} aria-labelledby="seller-final-cta">
      <div className="w-full">
        <div className="rounded-3xl bg-[#7C3AED] px-6 py-10 text-center sm:px-12 sm:py-12">
          <h2
            id="seller-final-cta"
            className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
          >
            {finalCta.title}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
            {finalCta.subtitle}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#seller-application-form"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-white px-7 py-3 text-base font-semibold text-[#7C3AED] shadow-sm transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#7C3AED] active:bg-violet-100 sm:w-auto"
              style={{ color: "#7C3AED" }}
              {...marketingDataAttr("cta_click", "seller_recruitment_final_apply")}
            >
              {finalCta.primary}
            </a>
            <a
              href="/contact/support"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-white/60 bg-transparent px-7 py-3 text-base font-semibold text-white transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#7C3AED] active:text-white sm:w-auto"
              style={{ color: "#FFFFFF", borderColor: "rgba(255,255,255,0.6)" }}
              {...marketingDataAttr("cta_click", "seller_recruitment_final_support")}
            >
              {finalCta.secondary}
            </a>
          </div>
          {finalCta.brandSignature ? (
            <p className="mt-6 text-sm font-semibold tracking-wide text-white/95">
              {finalCta.brandSignature}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
