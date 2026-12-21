/**
 * Post-inbox support reply → customer email dispatch.
 * Inbox persist remains authoritative. Email is best-effort and fail-closed.
 * Never invents provider success. Never sends internal notes.
 */

import { ingestEmailDeliveryFailure } from "@/lib/communication/operational-monitoring/ingest";
import {
  sendSupportTransactionalEmail,
  type SupportEmailDeliveryStatus,
  type SupportEmailSendResult,
} from "./email-transport";
import { persistSupportGuestReplyToken } from "./guest-reply-portal";
import { normalizeSupportRecipientEmail } from "./guest-reply-token";
import { resolveSupportEmailDeliveryLocale } from "./email-copy";

type RpcClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

export type SupportReplyEmailDispatchInput = {
  ticketId: string;
  ticketNumber: string;
  messageId: string;
  replyBody: string;
  /** Preferred explicit recipient from server-resolved ticket contact. */
  recipientEmail?: string | null;
  recipientName?: string | null;
  /** Guest tickets may include secure reply token. */
  includeGuestReplyToken?: boolean;
  idempotencyKey?: string | null;
  /** Recipient locale for customer-facing copy. Missing copy fails closed. */
  locale?: string | null;
  /** Optional Core client for guest-token persistence (secure association). */
  rpc?: RpcClient;
};

export type SupportReplyEmailDispatchResult = {
  attempted: boolean;
  deliveryStatus: SupportEmailDeliveryStatus | "inbox_only";
  emailStatus: SupportEmailSendResult["emailStatus"] | "not_attempted";
  providerMessageId: string | null;
  reason: string;
  guestReplyPath: string | null;
  guestTokenPersist: "persisted" | "core_not_applied" | "persist_failed" | "not_requested";
};

/**
 * Resolve customer reply recipient without inventing addresses.
 * Prefer explicit email, then optional Core RPC, then service-role guest/auth
 * lookup, then proven ticket item fields.
 */
export async function resolveSupportReplyRecipientEmail(input: {
  ticketId: string;
  explicitEmail?: string | null;
  rpc?: RpcClient;
  ticketItem?: Record<string, unknown> | null;
}): Promise<{
  email: string | null;
  source: string;
  reason: string;
  displayName?: string | null;
  ticketNumber?: string | null;
  locale?: string | null;
}> {
  const explicit = normalizeSupportRecipientEmail(input.explicitEmail ?? "");
  if (explicit) {
    return { email: explicit, source: "explicit", reason: "ok" };
  }

  if (input.rpc) {
    try {
      const { data, error } = await input.rpc.rpc(
        "get_platform_support_ticket_reply_recipient",
        { p_ticket_id: input.ticketId },
      );
      if (!error && data && typeof data === "object" && !Array.isArray(data)) {
        const row = data as Record<string, unknown>;
        const email = normalizeSupportRecipientEmail(
          typeof row.email === "string"
            ? row.email
            : typeof row.contact_email === "string"
              ? row.contact_email
              : "",
        );
        if (email && row.ok !== false) {
          return {
            email,
            source: "core_rpc",
            reason: "ok",
            displayName:
              typeof row.display_name === "string" ? row.display_name : null,
            ticketNumber:
              typeof row.ticket_number === "string" ? row.ticket_number : null,
            locale: typeof row.locale === "string" ? row.locale : null,
          };
        }
      }
    } catch {
      /* soft-fail — RPC may not exist yet */
    }
  }

  // Production gap fix: guest contacts exist but the recipient RPC was never
  // applied. Resolve via service role after inbox persist (access already proven).
  try {
    const { resolveSupportReplyRecipientFromCore } = await import(
      "./reply-recipient-core"
    );
    const fromCore = await resolveSupportReplyRecipientFromCore(input.ticketId);
    if (fromCore.email) {
      return {
        email: fromCore.email,
        source: fromCore.source,
        reason: fromCore.reason,
        displayName: fromCore.displayName,
        ticketNumber: fromCore.ticketNumber,
        locale: fromCore.locale,
      };
    }
  } catch {
    /* soft-fail — keep ticket_item / unresolved paths */
  }

  const item = input.ticketItem ?? {};
  for (const key of [
    "contact_email",
    "guest_email",
    "requester_email",
    "email",
    "submitter_email",
  ] as const) {
    const email = normalizeSupportRecipientEmail(
      typeof item[key] === "string" ? (item[key] as string) : "",
    );
    if (email) {
      return { email, source: `ticket_item.${key}`, reason: "ok" };
    }
  }

  return {
    email: null,
    source: "unresolved",
    reason:
      "No verified recipient email on ticket (guest_contact / contact_email missing from read model).",
  };
}

/**
 * After inbox persistence, attempt customer email. Gates stay fail-closed by default.
 */
export async function dispatchSupportReplyCustomerEmail(
  input: SupportReplyEmailDispatchInput,
): Promise<SupportReplyEmailDispatchResult> {
  const email = normalizeSupportRecipientEmail(input.recipientEmail ?? "");
  if (!email) {
    return {
      attempted: false,
      deliveryStatus: "inbox_only",
      emailStatus: "not_attempted",
      providerMessageId: null,
      reason: "recipient_unresolved",
      guestReplyPath: null,
      guestTokenPersist: "not_requested",
    };
  }

  const locale = resolveSupportEmailDeliveryLocale(input.locale);
  const result = await sendSupportTransactionalEmail({
    templateKey: "public-reply-to-customer",
    ticketId: input.ticketId,
    ticketNumber: input.ticketNumber,
    recipientEmail: email,
    recipientName: input.recipientName ?? null,
    bodyText: input.replyBody,
    idempotencyKey:
      input.idempotencyKey?.trim() ||
      `support-public-reply:${input.ticketId}:${input.messageId}`,
    includeGuestReplyToken: Boolean(input.includeGuestReplyToken),
    locale,
  });

  let guestTokenPersist: SupportReplyEmailDispatchResult["guestTokenPersist"] =
    "not_requested";
  if (result.guestTokenRecord) {
    const persisted = await persistSupportGuestReplyToken({
      tokenHash: result.guestTokenRecord.tokenHash,
      ticketId: result.guestTokenRecord.ticketId,
      recipientEmailNormalized: result.guestTokenRecord.recipientEmailNormalized,
      expiresAtIso: result.guestTokenRecord.expiresAtIso,
      messageId: input.messageId,
      locale,
      rpc: input.rpc,
    });
    guestTokenPersist = persisted.ok
      ? "persisted"
      : persisted.reason === "core_not_applied"
        ? "core_not_applied"
        : "persist_failed";
  }

  // Operational monitoring: record delivery failures (platform channel only; push/email disarmed).
  if (result.deliveryStatus === "failed" || result.emailStatus === "failed") {
    await ingestEmailDeliveryFailure({
      recordRef: input.messageId || input.ticketId,
      reasonCode: result.reason.slice(0, 200),
      rpc: input.rpc,
    }).catch(() => undefined);
  }

  return {
    attempted: true,
    deliveryStatus: result.deliveryStatus,
    emailStatus: result.emailStatus,
    providerMessageId: result.providerMessageId,
    reason: result.reason,
    guestReplyPath: result.guestReplyPath,
    guestTokenPersist,
  };
}

/** Owner-facing P0 diagnosis — no secrets, no network. */
export function diagnoseSupportReplyEmailFailure(input: {
  inboxPersisted: boolean;
  emailDispatch: SupportReplyEmailDispatchResult;
}): {
  customerEmailDelivery: "pass" | "fail";
  rootCauses: string[];
  nextOwnerAction: string;
} {
  const roots: string[] = [];
  if (!input.inboxPersisted) {
    roots.push("inbox_persist_failed");
  }
  if (input.emailDispatch.reason === "recipient_unresolved") {
    roots.push("recipient_unresolved");
  }
  if (input.emailDispatch.deliveryStatus === "blocked_gate_off") {
    roots.push("SUPPORT_EMAIL_TRANSPORT_ENABLED_or_DELIVERY_LIVE_off");
  }
  if (input.emailDispatch.deliveryStatus === "held") {
    roots.push("support_delivery_held_unexpected");
  }
  if (input.emailDispatch.deliveryStatus === "blocked_unconfigured") {
    roots.push("RESEND_API_KEY_missing_on_process");
  }
  if (input.emailDispatch.deliveryStatus === "failed") {
    roots.push("provider_send_failed");
  }
  if (input.emailDispatch.emailStatus === "not_attempted" && input.inboxPersisted) {
    roots.push("email_dispatch_not_attempted_after_inbox");
  }

  const pass =
    input.inboxPersisted &&
    (input.emailDispatch.emailStatus === "sent" ||
      input.emailDispatch.emailStatus === "queued");

  return {
    customerEmailDelivery: pass ? "pass" : "fail",
    rootCauses: roots.length ? roots : ["unknown"],
    nextOwnerAction: pass
      ? "none"
      : "Confirm Support feature gates + RESEND_API_KEY on the Platform runtime that serves ticket replies; recipient must resolve from ticket contact. Guest reply Core SQL YES if secure association still core_not_applied. No new Resend account/key/domain.",
  };
}
