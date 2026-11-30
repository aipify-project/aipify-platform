/**
 * In-app notification plan for tenant-commercial seller messages.
 * Fail-closed for email / mass send. No Growth Academy content.
 */
import { TENANT_SELLER_MESSAGES_PLANE } from "./contract";

export type TenantSellerMessageEvent =
  | "message_received"
  | "announcement_published"
  | "message_archived";

export type TenantSellerMessageRecipient = {
  userId: string;
  programId: string;
  ownerTenantId: string;
  status: string;
  preferredLocale?: string | null;
  organizationDefaultLanguage?: string | null;
  soundEnabled?: boolean;
};

export type TenantSellerMessageNotice = {
  plane: typeof TENANT_SELLER_MESSAGES_PLANE;
  event: TenantSellerMessageEvent;
  dedupeKey: string;
  userId: string;
  programId: string;
  ownerTenantId: string;
  locale: string;
  deepLinkPath: string;
  unread: true;
  sound: boolean;
  email: false;
};

export type TenantSellerMessagePlan =
  | { ok: true; notices: TenantSellerMessageNotice[] }
  | { ok: false; reason: string };

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

function normalizeLocale(raw: string | null | undefined): string | null {
  const base = String(raw ?? "")
    .trim()
    .toLowerCase()
    .split("-")[0];
  if (!base) return null;
  if (base === "nb" || base === "nn") return "no";
  return (LOCALES as readonly string[]).includes(base) ? base : null;
}

export function resolveTenantSellerNoticeLocale(
  recipient: TenantSellerMessageRecipient,
): string {
  return (
    normalizeLocale(recipient.preferredLocale) ??
    normalizeLocale(recipient.organizationDefaultLanguage) ??
    "en"
  );
}

export function planTenantSellerMessageNotifications(input: {
  event: TenantSellerMessageEvent;
  messageId: string;
  programId: string;
  ownerTenantId: string;
  recipients: readonly TenantSellerMessageRecipient[];
  alreadyDeliveredKeys?: readonly string[];
  emailRequested?: boolean;
  massSend?: boolean;
  coreApplied?: boolean;
}): TenantSellerMessagePlan {
  if (input.emailRequested === true) return { ok: false, reason: "email_not_authorized" };
  if (input.massSend === true) return { ok: false, reason: "mass_send_forbidden" };
  if (input.coreApplied === false) return { ok: false, reason: "core_not_applied" };
  if (!input.messageId.trim() || !input.programId.trim()) {
    return { ok: false, reason: "missing_message_scope" };
  }

  const delivered = new Set(input.alreadyDeliveredKeys ?? []);
  const notices: TenantSellerMessageNotice[] = [];
  for (const recipient of input.recipients) {
    if (recipient.status !== "active") continue;
    if (recipient.programId !== input.programId) continue;
    if (recipient.ownerTenantId !== input.ownerTenantId) continue;
    const dedupeKey = [
      "tcm",
      input.event,
      input.ownerTenantId,
      input.programId,
      input.messageId,
      recipient.userId,
    ].join(":");
    if (delivered.has(dedupeKey)) continue;
    delivered.add(dedupeKey);
    notices.push({
      plane: TENANT_SELLER_MESSAGES_PLANE,
      event: input.event,
      dedupeKey,
      userId: recipient.userId,
      programId: recipient.programId,
      ownerTenantId: recipient.ownerTenantId,
      locale: resolveTenantSellerNoticeLocale(recipient),
      deepLinkPath: `/app/sales-partner/messages?program_id=${encodeURIComponent(input.programId)}`,
      unread: true,
      sound: recipient.soundEnabled === true,
      email: false,
    });
  }
  return { ok: true, notices };
}
