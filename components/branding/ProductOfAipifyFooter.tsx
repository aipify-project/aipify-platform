"use client";

import {
  AIPIFY_PRODUCT_ATTRIBUTION_LABEL,
  buildProductOfAipifyUrl,
  type AipifyProductAttributionChannel,
  type AipifyProductAttributionModule,
  type AipifyProductAttributionPlacement,
} from "@/lib/aipify-product-attribution";

type Props = {
  module: AipifyProductAttributionModule;
  channel?: AipifyProductAttributionChannel;
  placement?: AipifyProductAttributionPlacement;
  contentKey?: string;
  label?: string;
  className?: string;
};

/**
 * Immutable vendor attribution — tenants may brand chrome, not remove this mark.
 */
export function ProductOfAipifyFooter({
  module,
  channel = "portal",
  placement = "footer",
  contentKey = "shell_footer",
  label = AIPIFY_PRODUCT_ATTRIBUTION_LABEL,
  className = "",
}: Props) {
  const built = buildProductOfAipifyUrl({ module, channel, placement, contentKey });
  const href = built.ok ? built.href : "https://aipify.ai/";

  return (
    <p
      className={`text-center text-[0.7rem] font-medium leading-relaxed text-[#94A3B8] ${className}`}
      data-aipify-brand-footer="product-of-aipify"
    >
      <a
        href={href}
        className="underline-offset-2 hover:underline"
        rel="noopener noreferrer"
        target="_blank"
      >
        {label}
      </a>
    </p>
  );
}
