"use client";

/**
 * Shared commerce integration provider logo.
 * Reads local assets from the CIC registry — never hotlinks.
 * Aipify purple Lucide fallback for API/Webhooks and Universal Tracking.
 */

import Image from "next/image";
import type { ComponentType } from "react";
import {
  CodeXml,
  CreditCard,
  Globe,
  Link as LinkIcon,
  ShoppingBag,
  Webhook,
} from "lucide-react";
import {
  getCicProvider,
  type CicCategoryIcon,
  type CicProviderId,
} from "@/lib/commerce-integration-center";

const CATEGORY_ICONS: Record<
  CicCategoryIcon,
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  "shopping-bag": ShoppingBag,
  "credit-card": CreditCard,
  globe: Globe,
  "code-xml": CodeXml,
  webhook: Webhook,
  link: LinkIcon,
};

export type IntegrationProviderLogoProps = {
  providerId: CicProviderId;
  /** Override registry path when needed. */
  src?: string | null;
  categoryIcon?: CicCategoryIcon;
  /** Visual arena height (px class). Default h-14 (56px). */
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZE_CLASS = {
  sm: "h-8",
  md: "h-14",
  lg: "h-16",
} as const;

const FALLBACK_WELL = {
  sm: "h-8 w-8",
  md: "h-14 w-14",
  lg: "h-16 w-16",
} as const;

const FALLBACK_ICON = {
  sm: "h-4 w-4",
  md: "h-7 w-7",
  lg: "h-8 w-8",
} as const;

export function IntegrationProviderLogo({
  providerId,
  src,
  categoryIcon,
  size = "md",
  className = "",
}: IntegrationProviderLogoProps) {
  const provider = getCicProvider(providerId);
  const resolvedSrc = src ?? provider?.brand.src ?? null;
  const iconKey = categoryIcon ?? provider?.brand.categoryIcon ?? "shopping-bag";
  const useAipifyIcon =
    provider?.brand.status === "AIPIFY_ICON" || resolvedSrc == null;
  const FallbackIcon = CATEGORY_ICONS[iconKey];

  if (!useAipifyIcon && resolvedSrc) {
    return (
      <span
        className={`inline-flex items-center justify-center ${SIZE_CLASS[size]} ${className}`}
      >
        <Image
          src={resolvedSrc}
          alt=""
          width={220}
          height={56}
          className={`${SIZE_CLASS[size]} w-auto max-w-full object-contain`}
          unoptimized
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)] ${FALLBACK_WELL[size]} ${className}`}
      aria-hidden
    >
      <FallbackIcon className={FALLBACK_ICON[size]} />
    </span>
  );
}
