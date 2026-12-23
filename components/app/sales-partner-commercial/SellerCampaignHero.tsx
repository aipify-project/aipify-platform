"use client";

import Image from "next/image";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";

export const SELLER_CAMPAIGN_HERO_SRC = "/brand/sales-partner/campaign-hero.webp";
export const SELLER_CAMPAIGN_HERO_WIDTH = 1672;
export const SELLER_CAMPAIGN_HERO_HEIGHT = 941;

export function SellerCampaignHero({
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
      aria-labelledby="seller-campaign-hero-title"
      className="overflow-hidden rounded-2xl border border-[#E4DDF5] bg-[#F6F1FC]"
    >
      <div className="grid items-center gap-4 p-4 md:min-h-[220px] md:grid-cols-[minmax(0,1fr)_minmax(260px,400px)] md:gap-6 md:p-4">
        <div className="flex min-w-0 flex-col justify-center gap-3">
          <h1
            id="seller-campaign-hero-title"
            className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]"
          >
            {title}
          </h1>
          <p className="max-w-xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{body}</p>
          <div>
            <HomeKompisHelpButton label={kompisLabel} query={kompisQuery} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[400px] md:max-w-none">
          <Image
            src={SELLER_CAMPAIGN_HERO_SRC}
            alt={imageAlt}
            width={SELLER_CAMPAIGN_HERO_WIDTH}
            height={SELLER_CAMPAIGN_HERO_HEIGHT}
            sizes="(max-width: 768px) 100vw, 400px"
            className="h-auto max-h-[188px] w-full rounded-xl object-contain md:max-h-[220px]"
            priority
          />
        </div>
      </div>
    </section>
  );
}
