/**
 * Safe Product of Aipify attribution URL builder.
 * Destination is fixed to aipify.ai — never an arbitrary redirect.
 * No recipient, tenant, email, or token parameters.
 */

import {
  AIPIFY_PRODUCT_ATTRIBUTION_CHANNELS,
  AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION,
  AIPIFY_PRODUCT_ATTRIBUTION_MODULES,
  AIPIFY_PRODUCT_ATTRIBUTION_PLACEMENTS,
  AIPIFY_PRODUCT_ATTRIBUTION_UTM,
  type AipifyProductAttributionChannel,
  type AipifyProductAttributionModule,
  type AipifyProductAttributionPlacement,
} from "./constants";

export type BuildProductOfAipifyUrlInput = {
  module: string;
  channel: string;
  placement: string;
  contentKey?: string | null;
};

function isAllowlisted<T extends string>(value: string, list: readonly T[]): value is T {
  return (list as readonly string[]).includes(value);
}

export function isAllowlistedAttributionModule(
  value: string,
): value is AipifyProductAttributionModule {
  return isAllowlisted(value, AIPIFY_PRODUCT_ATTRIBUTION_MODULES);
}

export function isAllowlistedAttributionChannel(
  value: string,
): value is AipifyProductAttributionChannel {
  return isAllowlisted(value, AIPIFY_PRODUCT_ATTRIBUTION_CHANNELS);
}

export function isAllowlistedAttributionPlacement(
  value: string,
): value is AipifyProductAttributionPlacement {
  return isAllowlisted(value, AIPIFY_PRODUCT_ATTRIBUTION_PLACEMENTS);
}

function sanitizeContentToken(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Reject spaces / unsafe characters — do not silently rewrite for URL building.
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed) || trimmed.length > 64) return null;
  return trimmed.toLowerCase();
}

export function buildProductOfAipifyUrl(
  input: BuildProductOfAipifyUrlInput,
): { ok: true; href: string } | { ok: false; reason: "invalid_allowlist" | "invalid_content" } {
  if (
    !isAllowlistedAttributionModule(input.module) ||
    !isAllowlistedAttributionChannel(input.channel) ||
    !isAllowlistedAttributionPlacement(input.placement)
  ) {
    return { ok: false, reason: "invalid_allowlist" };
  }

  const content = sanitizeContentToken(input.contentKey);
  if (input.contentKey != null && input.contentKey.trim() !== "" && content == null) {
    return { ok: false, reason: "invalid_content" };
  }

  const url = new URL(AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION);
  url.searchParams.set("utm_source", AIPIFY_PRODUCT_ATTRIBUTION_UTM.source);
  url.searchParams.set(
    "utm_medium",
    input.channel === "email" ? AIPIFY_PRODUCT_ATTRIBUTION_UTM.medium : input.channel,
  );
  url.searchParams.set("utm_campaign", AIPIFY_PRODUCT_ATTRIBUTION_UTM.campaign);
  const parts = [input.module, content].filter(Boolean);
  url.searchParams.set("utm_content", parts.join("__"));
  return { ok: true, href: url.toString() };
}

/** @deprecated Prefer buildProductOfAipifyUrl — kept for earlier call sites. */
export function buildProductOfAipifyHref(input: {
  module: AipifyProductAttributionModule;
  channel: AipifyProductAttributionChannel;
  placement: AipifyProductAttributionPlacement;
  templateKey?: string | null;
}): string {
  const built = buildProductOfAipifyUrl({
    module: input.module,
    channel: input.channel,
    placement: input.placement,
    contentKey: input.templateKey,
  });
  return built.ok ? built.href : AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION;
}

export function isFixedProductOfAipifyDestination(href: string): boolean {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return host === "aipify.ai" || host === "www.aipify.ai";
  } catch {
    return false;
  }
}

export const isFixedAipifyAttributionDestination = isFixedProductOfAipifyDestination;

export function buildProductOfAipifyClickPath(
  input: BuildProductOfAipifyUrlInput,
): string | null {
  if (
    !isAllowlistedAttributionModule(input.module) ||
    !isAllowlistedAttributionChannel(input.channel) ||
    !isAllowlistedAttributionPlacement(input.placement)
  ) {
    return null;
  }
  const params = new URLSearchParams({
    module: input.module,
    channel: input.channel,
    placement: input.placement,
  });
  const content = sanitizeContentToken(input.contentKey);
  if (input.contentKey != null && input.contentKey.trim() !== "" && content == null) {
    return null;
  }
  if (content) params.set("content", content);
  return `/api/aipify/product-attribution/click?${params.toString()}`;
}
