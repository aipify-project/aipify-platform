/**
 * Agent 3 notification plan for a committed shared-marketing publish.
 * Consumes Agent 4's SharedMarketingPublishEvent. Does not send email,
 * write a bell row, or treat a draft as published.
 */
import {
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  type SharedMarketingProgramKind,
  type SharedMarketingPublishEvent,
} from "./channel-formats";

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

export type PublicationNoticeStatus = "draft" | "published" | "withdrawn";

export type PublicationSellerRecipient = {
  sellerId: string;
  programKind: SharedMarketingProgramKind;
  ownerTenantId: string;
  status: string;
  preferredLocale?: string | null;
  organizationDefaultLanguage?: string | null;
  soundEnabled?: boolean;
};

export type PublicationNotice = {
  eventType: SharedMarketingPublishEvent["eventType"];
  dedupeKey: string;
  sellerId: string;
  programKind: SharedMarketingProgramKind;
  ownerTenantId: string;
  locale: string;
  deepLinkPath: string;
  unread: true;
  sound: boolean;
  email: false;
};

export type PublicationPlan =
  | { ok: true; notices: PublicationNotice[] }
  | { ok: false; reason: string };

function normalizeLocale(raw: string | null | undefined): string | null {
  const base = String(raw ?? "")
    .trim()
    .toLowerCase()
    .split("-")[0];
  if (!base) return null;
  if (base === "nb" || base === "nn") return "no";
  return (LOCALES as readonly string[]).includes(base) ? base : null;
}

export function resolveSellerNoticeLocale(recipient: PublicationSellerRecipient): string {
  return (
    normalizeLocale(recipient.preferredLocale) ??
    normalizeLocale(recipient.organizationDefaultLanguage) ??
    "en"
  );
}

export function planSharedMarketingPublicationNotifications(input: {
  event: SharedMarketingPublishEvent | null;
  publicationStatus: PublicationNoticeStatus;
  committed: boolean;
  recipients: readonly PublicationSellerRecipient[];
  alreadyDeliveredKeys?: readonly string[];
  publishActivated?: boolean;
}): PublicationPlan {
  const activated = input.publishActivated ?? SHARED_MARKETING_PUBLISH_ACTIVATED;
  if (!activated) return { ok: false, reason: "publish_not_activated" };
  if (!input.committed) return { ok: false, reason: "not_committed" };
  if (input.publicationStatus === "draft") return { ok: false, reason: "draft_not_visible" };
  if (input.publicationStatus === "withdrawn") {
    return { ok: false, reason: "withdraw_not_in_contract" };
  }
  if (!input.event || input.event.eventType !== "shared_marketing.package_published") {
    return { ok: false, reason: "missing_committed_event" };
  }

  const delivered = new Set(input.alreadyDeliveredKeys ?? []);
  const notices: PublicationNotice[] = [];
  for (const recipient of input.recipients) {
    if (recipient.status !== "active") continue;
    if (recipient.programKind !== input.event.programKind) continue;
    if (recipient.ownerTenantId !== input.event.ownerTenantId) continue;
    const dedupeKey = `${input.event.dedupeKey}:${recipient.sellerId}`;
    if (delivered.has(dedupeKey)) continue;
    delivered.add(dedupeKey);
    notices.push({
      eventType: input.event.eventType,
      dedupeKey,
      sellerId: recipient.sellerId,
      programKind: recipient.programKind,
      ownerTenantId: recipient.ownerTenantId,
      locale: resolveSellerNoticeLocale(recipient),
      deepLinkPath: input.event.sellerDeepLinkPath,
      unread: true,
      sound: recipient.soundEnabled === true,
      email: false,
    });
  }
  return { ok: true, notices };
}
