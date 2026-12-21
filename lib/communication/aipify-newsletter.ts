/**
 * Twice-monthly Aipify product newsletter — draft/schedule contract (V21).
 * Audience, schedule activation, and live sends require separate exact owner YES.
 * Transport remains closed; no automatic enrollment of merchant sellers.
 */

import { LOCALES, type Locale, isValidLocale } from "@/lib/i18n/config";
import {
  marketingEmailFooterEligibility,
  renderAipifySystemEmailFooter,
} from "@/lib/aipify-product-attribution/email-system-footer";

export const AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED = false as const;
export const AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED = false as const;

/** Proposed default — owner must approve before activation. */
export const AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE = {
  daysOfMonth: [1, 15] as const,
  hour: 10,
  minute: 0,
  timeZone: "Europe/Oslo",
} as const;

export const AIPIFY_NEWSLETTER_AUDIENCE_RULES = {
  includeAppCustomers: true,
  includeGrowthPartners: true,
  /** Merchant sellers excluded unless independently Aipify customer/partner. */
  includeExternalMerchantSellersByDefault: false,
  requireMarketingEligibility: true,
  dedupeByCanonicalRecipientAndNormalizedAddress: true,
} as const;

export const AIPIFY_NEWSLETTER_LIFECYCLE = [
  "draft",
  "reviewed",
  "approved",
  "scheduled",
  "queued",
  "processing",
  "completed",
  "partial",
  "failed",
  "cancelled",
  "paused",
] as const;

export type AipifyNewsletterLifecycle = (typeof AIPIFY_NEWSLETTER_LIFECYCLE)[number];

export type AipifyNewsletterProductCard = {
  productKey: string;
  name: string;
  description: string;
  imageUrl: string | null;
  benefits: string[];
  priceLabel: string | null;
  ctaHref: string;
  highlight: boolean;
  available: boolean;
};

export type AipifyNewsletterDraft = {
  occurrenceKey: string;
  locale: Locale;
  introHtml: string;
  introPlain: string;
  products: AipifyNewsletterProductCard[];
  unsubscribeHref: string;
  preferencesHref: string;
  lifecycle: AipifyNewsletterLifecycle;
  scheduleActivated: false;
  transportAllowed: false;
};

export function resolveNewsletterLocale(locale: string | null | undefined): Locale | "" {
  const code = (locale ?? "").trim().toLowerCase();
  if (isValidLocale(code)) return code;
  return "";
}

export function buildNewsletterOccurrenceKey(input: {
  year: number;
  month: number;
  dayOfMonth: 1 | 15;
}): string {
  const mm = String(input.month).padStart(2, "0");
  const dd = String(input.dayOfMonth).padStart(2, "0");
  return `aipify_newsletter:${input.year}-${mm}-${dd}`;
}

/**
 * Next proposed occurrence after `from` in Europe/Oslo calendar terms.
 * Does not activate a live schedule.
 */
export function nextProposedNewsletterOccurrence(
  from: Date = new Date(),
): { dayOfMonth: 1 | 15; occurrenceKey: string; note: string } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(from).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]),
  ) as { year: string; month: string; day: string };
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);

  if (day < 1) {
    /* unreachable */
  }
  if (day <= 1) {
    return {
      dayOfMonth: 1,
      occurrenceKey: buildNewsletterOccurrenceKey({ year, month, dayOfMonth: 1 }),
      note: "proposed_only_not_activated",
    };
  }
  if (day <= 15) {
    return {
      dayOfMonth: 15,
      occurrenceKey: buildNewsletterOccurrenceKey({ year, month, dayOfMonth: 15 }),
      note: "proposed_only_not_activated",
    };
  }
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return {
    dayOfMonth: 1,
    occurrenceKey: buildNewsletterOccurrenceKey({
      year: nextYear,
      month: nextMonth,
      dayOfMonth: 1,
    }),
    note: "proposed_only_not_activated",
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderAipifyNewsletterDraft(input: {
  locale: string;
  intro: string;
  products: AipifyNewsletterProductCard[];
  unsubscribeHref: string;
  preferencesHref: string;
  occurrenceKey: string;
}): {
  ok: true;
  draft: AipifyNewsletterDraft;
  html: string;
  plainText: string;
  subject: string;
} | { ok: false; reason: "transport_blocked" | "empty_intro" | "unsafe_link" | "missing_locale_copy" } {
  if (AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) {
    return { ok: false, reason: "transport_blocked" };
  }
  const intro = input.intro.trim();
  if (!intro) return { ok: false, reason: "empty_intro" };

  for (const href of [input.unsubscribeHref, input.preferencesHref, ...input.products.map((p) => p.ctaHref)]) {
    try {
      const u = new URL(href, "https://app.aipify.ai");
      if (u.protocol !== "https:" && !href.startsWith("/")) {
        return { ok: false, reason: "unsafe_link" };
      }
    } catch {
      return { ok: false, reason: "unsafe_link" };
    }
  }

  const locale = resolveNewsletterLocale(input.locale);
  if (!locale) return { ok: false, reason: "missing_locale_copy" };
  const footer = renderAipifySystemEmailFooter({
    locale,
    eligibility: marketingEmailFooterEligibility(true),
    module: "system_email",
    contentKey: "newsletter",
  });

  const visibleProducts = input.products.filter((p) => p.available);
  const productBlocks = visibleProducts
    .map((p) => {
      const img = p.imageUrl
        ? `<img src="${escapeHtml(p.imageUrl)}" alt="" width="100%" style="display:block;border:0;border-radius:12px;max-height:180px;object-fit:cover;" />`
        : "";
      const benefits = p.benefits
        .slice(0, 4)
        .map((b) => `<li style="margin:0 0 4px;color:#475569;">${escapeHtml(b)}</li>`)
        .join("");
      const price = p.priceLabel
        ? `<p style="margin:8px 0 0;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(p.priceLabel)}</p>`
        : "";
      return `<tr><td style="padding:16px 0;border-bottom:1px solid #e2e8f0;">
        ${img}
        <p style="margin:12px 0 4px;font-size:17px;font-weight:700;color:#0f172a;">${escapeHtml(p.name)}</p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#475569;">${escapeHtml(p.description)}</p>
        ${benefits ? `<ul style="margin:10px 0 0;padding-left:18px;font-size:13px;">${benefits}</ul>` : ""}
        ${price}
        <p style="margin:12px 0 0;"><a href="${escapeHtml(p.ctaHref)}" style="color:#7C3AED;font-weight:600;text-decoration:none;">→</a></p>
      </td></tr>`;
    })
    .join("");

  const subjectByLocale: Record<Locale, string> = {
    en: "Aipify product update",
    no: "Aipify produktoppdatering",
    sv: "Aipify produktuppdatering",
    da: "Aipify produktopdatering",
    pl: "Aktualizacja produktów Aipify",
    uk: "Оновлення продуктів Aipify",
    es: "Actualización de productos Aipify",
  };

  const html = `<!DOCTYPE html><html lang="${locale}"><body style="margin:0;background:#F7F6F3;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F6F3;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:28px 24px;border:1px solid #e2e8f0;">
        <tr><td>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(intro)}</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${productBlocks}</table>
          <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;text-align:center;">
            <a href="${escapeHtml(input.unsubscribeHref)}" style="color:#94a3b8;">Unsubscribe</a>
            ·
            <a href="${escapeHtml(input.preferencesHref)}" style="color:#94a3b8;">Preferences</a>
          </p>
          ${footer.html}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const plainText = [
    intro,
    "",
    ...visibleProducts.flatMap((p) => [
      p.name,
      p.description,
      p.priceLabel ?? "",
      p.ctaHref,
      "",
    ]),
    `Unsubscribe: ${input.unsubscribeHref}`,
    `Preferences: ${input.preferencesHref}`,
    footer.plainText.trim(),
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    ok: true,
    draft: {
      occurrenceKey: input.occurrenceKey,
      locale,
      introHtml: escapeHtml(intro),
      introPlain: intro,
      products: visibleProducts,
      unsubscribeHref: input.unsubscribeHref,
      preferencesHref: input.preferencesHref,
      lifecycle: "draft",
      scheduleActivated: false,
      transportAllowed: false,
    },
    html,
    plainText,
    subject: subjectByLocale[locale],
  };
}

export function assertNewsletterNotScheduled(): void {
  if (AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED) {
    throw new Error("aipify_newsletter_schedule_unexpectedly_open");
  }
}

export function newsletterSupportedLocales(): readonly Locale[] {
  return LOCALES;
}

/**
 * Deduplicate by opaque recipient ref + normalized address key.
 * Does not merge accounts or mutate identity stores.
 */
export function dedupeNewsletterRecipients(
  rows: Array<{ recipientRef: string; addressKey: string }>,
): Array<{ recipientRef: string; addressKey: string }> {
  const seen = new Set<string>();
  const out: Array<{ recipientRef: string; addressKey: string }> = [];
  for (const row of rows) {
    const ref = row.recipientRef.trim();
    const addr = row.addressKey.trim().toLowerCase();
    if (!ref || !addr) continue;
    const key = `${ref}::${addr}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ recipientRef: ref, addressKey: addr });
  }
  return out;
}
