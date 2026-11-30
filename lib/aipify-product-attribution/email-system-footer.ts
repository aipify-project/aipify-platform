/**
 * Approved Aipify system email footer (V21).
 * One shared renderer for Aipify-controlled outbound email.
 * Recruitment CTA is promotional — only when marketingEligible.
 * Neutral attribution always present (Product of Aipify + copyright).
 */

import type { Locale } from "@/lib/i18n/config";
import { isValidLocale } from "@/lib/i18n/config";
import { buildProductOfAipifyUrl } from "./url";
import { AIPIFY_PRODUCT_ATTRIBUTION_LABEL } from "./constants";

/** Canonical tracked recruitment path — redirects to Growth Partners apply. */
export const AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH = "/r/email-salepartner" as const;
export const AIPIFY_EMAIL_SALEPARTNER_TRACK_URL =
  "https://aipify.ai/r/email-salepartner" as const;
export const AIPIFY_EMAIL_SALEPARTNER_DESTINATION =
  "https://aipify.ai/growth-partners#apply" as const;
/** Legacy alias — same campaign, no duplicate product surface. */
export const AIPIFY_EMAIL_SALEPARTNER_ALIAS_PATH = "/email-salepartner" as const;

/**
 * Absolute wordmark for email clients (owned Aipify host).
 * Dark logo on white footer card — matches approved purple wordmark intent.
 */
export const AIPIFY_EMAIL_WORDMARK_URL =
  "https://aipify.ai/website-kompis/design-v1/brand/aipify-logo-dark.png" as const;

export const AIPIFY_EMAIL_FOOTER_COPYRIGHT = "© Aipify Group AS · Norway" as const;

export type EmailFooterEligibility = {
  /**
   * When true, render Growth Partner recruitment CTA.
   * Transactional/auth/security and recipients without marketing permission → false.
   */
  marketingEligible: boolean;
  /** Documented reason when CTA omitted — for audit, never shown to recipient. */
  exclusionReason?:
    | "transactional_required"
    | "auth_or_security"
    | "no_marketing_permission"
    | "tenant_policy"
    | "provider_controlled"
    | "unknown";
};

export type AipifySystemEmailFooterCopy = {
  tagline: string;
  recruitHeading: string;
  recruitBody: string;
  recruitCta: string;
  productOfAipify: string;
  copyright: string;
};

const FOOTER_COPY: Record<Locale, AipifySystemEmailFooterCopy> = {
  en: {
    tagline: "Works for you.",
    recruitHeading: "Become an Aipify Sales Partner",
    recruitBody: "Discover how you can earn commission by recommending Aipify products.",
    recruitCta: "Learn more and become a seller",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  no: {
    tagline: "Jobber for deg.",
    recruitHeading: "Bli en Aipify Sales Partner",
    recruitBody: "Oppdag muligheten til å tjene provisjon ved å anbefale Aipifys produkter.",
    recruitCta: "Les mer og bli selger",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  sv: {
    tagline: "Jobbar för dig.",
    recruitHeading: "Bli en Aipify Sales Partner",
    recruitBody: "Upptäck hur du kan tjäna provision genom att rekommendera Aipifys produkter.",
    recruitCta: "Läs mer och bli säljare",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  da: {
    tagline: "Arbejder for dig.",
    recruitHeading: "Bliv Aipify Sales Partner",
    recruitBody: "Opdag muligheden for at tjene provision ved at anbefale Aipifys produkter.",
    recruitCta: "Læs mere og bliv sælger",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  pl: {
    tagline: "Pracuje dla Ciebie.",
    recruitHeading: "Zostań partnerem sprzedaży Aipify",
    recruitBody: "Odkryj, jak zarabiać prowizję, polecając produkty Aipify.",
    recruitCta: "Dowiedz się więcej i zostań sprzedawcą",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  uk: {
    tagline: "Працює для вас.",
    recruitHeading: "Станьте партнером з продажу Aipify",
    recruitBody: "Дізнайтеся, як отримувати комісію, рекомендуючи продукти Aipify.",
    recruitCta: "Дізнатися більше та стати продавцем",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
  es: {
    tagline: "Trabaja para ti.",
    recruitHeading: "Conviértete en socio de ventas de Aipify",
    recruitBody: "Descubre cómo ganar comisión recomendando productos de Aipify.",
    recruitCta: "Más información y hazte vendedor",
    productOfAipify: `${AIPIFY_PRODUCT_ATTRIBUTION_LABEL}™`,
    copyright: AIPIFY_EMAIL_FOOTER_COPYRIGHT,
  },
};

export function resolveEmailFooterLocale(locale: string | null | undefined): Locale {
  const code = (locale ?? "en").trim().toLowerCase();
  if (isValidLocale(code)) return code;
  return "en";
}

export function getAipifySystemEmailFooterCopy(locale: string | null | undefined): AipifySystemEmailFooterCopy {
  return FOOTER_COPY[resolveEmailFooterLocale(locale)];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type RenderAipifySystemEmailFooterInput = {
  locale: string;
  eligibility: EmailFooterEligibility;
  /** Attribution module for Product of Aipify link allowlist. */
  module?: string;
  /** Template / event key for utm_content on Product of Aipify only. */
  contentKey?: string | null;
  /** Absolute logo override — must be https on owned Aipify host. */
  wordmarkUrl?: string;
};

export type AipifySystemEmailFooterRender = {
  html: string;
  plainText: string;
  locale: Locale;
  marketingCtaIncluded: boolean;
  exclusionReason: EmailFooterEligibility["exclusionReason"] | null;
  recruitHref: string | null;
  productOfAipifyHref: string;
  wordmarkUrl: string;
};

function isSafeOwnedWordmark(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return host === "aipify.ai" || host === "www.aipify.ai" || host === "app.aipify.ai";
  } catch {
    return false;
  }
}

/**
 * Render the approved common email footer.
 * Never invents marketing consent — caller must pass truthful eligibility.
 */
export function renderAipifySystemEmailFooter(
  input: RenderAipifySystemEmailFooterInput,
): AipifySystemEmailFooterRender {
  const locale = resolveEmailFooterLocale(input.locale);
  const copy = FOOTER_COPY[locale];
  const includeRecruit = input.eligibility.marketingEligible === true;
  const wordmarkUrl =
    input.wordmarkUrl && isSafeOwnedWordmark(input.wordmarkUrl)
      ? input.wordmarkUrl
      : AIPIFY_EMAIL_WORDMARK_URL;

  const attribution = buildProductOfAipifyUrl({
    module: input.module ?? "system_email",
    channel: "email",
    placement: "email_footer",
    contentKey: input.contentKey ?? "system_footer",
  });
  const productHref = attribution.ok ? attribution.href : "https://aipify.ai/";
  const recruitHref = includeRecruit ? AIPIFY_EMAIL_SALEPARTNER_TRACK_URL : null;

  const recruitHtml = includeRecruit
    ? `
      <tr><td style="padding:0 24px 8px;text-align:center;">
        <div style="height:1px;background:#e2e8f0;line-height:1px;font-size:1px;">&nbsp;</div>
      </td></tr>
      <tr><td style="padding:16px 24px 4px;text-align:center;">
        <p style="margin:0;font-size:16px;line-height:1.35;font-weight:700;color:#0f172a;">${escapeHtml(copy.recruitHeading)}</p>
      </td></tr>
      <tr><td style="padding:4px 28px 16px;text-align:center;">
        <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">${escapeHtml(copy.recruitBody)}</p>
      </td></tr>
      <tr><td style="padding:0 24px 20px;text-align:center;">
        <a href="${escapeHtml(recruitHref!)}" style="display:inline-block;background:#0f172a;color:#ffffff;padding:12px 22px;border-radius:999px;text-decoration:none;font-size:14px;font-weight:600;" rel="noopener noreferrer">${escapeHtml(copy.recruitCta)}</a>
      </td></tr>`
    : "";

  const html = `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:24px 0 0;border-collapse:collapse;">
  <tr><td align="center">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;border-collapse:separate;">
      <tr><td style="padding:28px 24px 8px;text-align:center;">
        <img src="${escapeHtml(wordmarkUrl)}" alt="Aipify" width="140" height="auto" style="display:inline-block;max-width:160px;height:auto;border:0;outline:none;text-decoration:none;" />
      </td></tr>
      <tr><td style="padding:4px 24px 16px;text-align:center;">
        <p style="margin:0;font-size:13px;line-height:1.4;color:#94a3b8;">${escapeHtml(copy.tagline)}</p>
      </td></tr>
      ${recruitHtml}
      <tr><td style="padding:0 24px 8px;text-align:center;">
        <div style="height:1px;background:#e2e8f0;line-height:1px;font-size:1px;">&nbsp;</div>
      </td></tr>
      <tr><td style="padding:14px 24px 4px;text-align:center;">
        <p style="margin:0;font-size:12px;line-height:1.4;color:#64748b;"><a href="${escapeHtml(productHref)}" style="color:#64748b;text-decoration:none;" rel="noopener noreferrer">${escapeHtml(copy.productOfAipify)}</a></p>
      </td></tr>
      <tr><td style="padding:4px 24px 22px;text-align:center;">
        <p style="margin:0;font-size:11px;line-height:1.4;color:#94a3b8;">${escapeHtml(copy.copyright)}</p>
      </td></tr>
    </table>
  </td></tr>
</table>`.trim();

  const plainParts = [
    "—",
    "Aipify",
    copy.tagline,
    ...(includeRecruit
      ? ["", copy.recruitHeading, copy.recruitBody, `${copy.recruitCta}: ${recruitHref}`]
      : []),
    "",
    copy.productOfAipify,
    productHref,
    copy.copyright,
  ];

  return {
    html,
    plainText: `\n\n${plainParts.join("\n")}\n`,
    locale,
    marketingCtaIncluded: includeRecruit,
    exclusionReason: includeRecruit ? null : (input.eligibility.exclusionReason ?? "unknown"),
    recruitHref,
    productOfAipifyHref: productHref,
    wordmarkUrl,
  };
}

/** Strictly necessary / auth notices — never attach recruitment CTA. */
export function transactionalEmailFooterEligibility(): EmailFooterEligibility {
  return { marketingEligible: false, exclusionReason: "transactional_required" };
}

export function marketingEmailFooterEligibility(allowed: boolean): EmailFooterEligibility {
  return allowed
    ? { marketingEligible: true }
    : { marketingEligible: false, exclusionReason: "no_marketing_permission" };
}
