"use client";

import Image from "next/image";
import Link from "next/link";
import { SELLER_ACADEMY_HUB_ROUTE } from "@/lib/certified-sales-partner/academy/seller-academy-journey";

export const ACADEMY_CERTIFICATES_HERO_SRC = "/brand/academy/certificates-hero.webp";
export const ACADEMY_CERTIFICATES_HERO_WIDTH = 1672;
export const ACADEMY_CERTIFICATES_HERO_HEIGHT = 941;

export type AcademyCertificatesHeroLabels = {
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  heroCta: string;
  heroImageAlt: string;
};

export function AcademyCertificatesHero({ labels }: { labels: AcademyCertificatesHeroLabels }) {
  return (
    <section
      aria-labelledby="academy-certificates-hero-title"
      className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)]"
    >
      <div className="grid items-center gap-4 p-4 sm:gap-5 sm:p-5 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)] lg:gap-8 lg:p-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7C3AED]">
            {labels.heroEyebrow}
          </p>
          <h1
            id="academy-certificates-hero-title"
            className="mt-2 text-2xl font-semibold text-[color:var(--aipify-text-primary)] sm:text-[1.75rem]"
          >
            {labels.heroTitle}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {labels.heroDescription}
          </p>
          <Link
            href={SELLER_ACADEMY_HUB_ROUTE}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2 sm:mt-5"
          >
            {labels.heroCta}
          </Link>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl">
          <Image
            src={ACADEMY_CERTIFICATES_HERO_SRC}
            alt={labels.heroImageAlt}
            width={ACADEMY_CERTIFICATES_HERO_WIDTH}
            height={ACADEMY_CERTIFICATES_HERO_HEIGHT}
            sizes="(min-width: 1024px) 58vw, 100vw"
            className="h-auto w-full object-contain"
            priority
          />
        </div>
      </div>
    </section>
  );
}
