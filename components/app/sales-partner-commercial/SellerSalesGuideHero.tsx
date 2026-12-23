"use client";

import Image from "next/image";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";

export const SELLER_SALES_GUIDE_HERO_SRC = "/brand/sales-partner/sales-guide-hero.webp";
export const SELLER_SALES_GUIDE_HERO_WIDTH = 1672;
export const SELLER_SALES_GUIDE_HERO_HEIGHT = 941;

export function SellerSalesGuideHero({
  title,
  body,
  imageAlt,
  kompisLabel,
  kompisQuery,
}: {
  title: string;
  body: string;
  imageAlt: string;
  kompisLabel: string;
  kompisQuery: string;
}) {
  return (
    <section
      aria-labelledby="seller-sales-guide-hero-title"
      className="overflow-hidden rounded-2xl border border-[#E4DDF5] bg-[#F6F1FC]"
    >
      <div className="grid items-center gap-4 p-4 sm:gap-5 sm:p-5 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)] lg:gap-8 lg:p-6">
        <div className="min-w-0">
          <h1
            id="seller-sales-guide-hero-title"
            className="text-2xl font-semibold text-[color:var(--aipify-text-primary)] sm:text-[1.75rem]"
          >
            {title}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{body}</p>
          <div className="mt-4 sm:mt-5">
            <HomeKompisHelpButton label={kompisLabel} query={kompisQuery} />
          </div>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl">
          <Image
            src={SELLER_SALES_GUIDE_HERO_SRC}
            alt={imageAlt}
            width={SELLER_SALES_GUIDE_HERO_WIDTH}
            height={SELLER_SALES_GUIDE_HERO_HEIGHT}
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="h-auto w-full object-contain"
            priority
          />
        </div>
      </div>
    </section>
  );
}
