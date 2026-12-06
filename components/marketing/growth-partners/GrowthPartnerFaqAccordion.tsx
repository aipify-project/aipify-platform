"use client";

import { ChevronDown } from "lucide-react";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  faq: GrowthPartnersPageRedesignLabels["faq"];
};

const SECTION = "py-10 sm:py-12 lg:py-14";

export default function GrowthPartnerFaqAccordion({ faq }: Props) {
  const items = Array.isArray(faq?.items) ? faq.items : [];

  return (
    <section aria-labelledby="gp-faq-title" className={SECTION}>
      <div className="mx-auto w-full max-w-3xl">
        <h2
          id="gp-faq-title"
          className="text-center text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
        >
          {faq.title}
        </h2>
        <div className="mt-8 grid gap-3">
          {items.map((item) => (
            <details key={item.question} className="kompis-web-sales-faq-item">
              <summary>
                <span>{item.question}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
