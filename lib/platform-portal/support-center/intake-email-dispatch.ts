/**
 * Post-intake Support emails — confirmation to visitor + notify Support admins.
 * Reuses sendSupportTransactionalEmail (shared Resend). Never invents success.
 */

import "server-only";

import { parseConfiguredNotifyEmails } from "@/lib/growth-partner-signup/admin-notify-settings";
import { sendSupportTransactionalEmail } from "./email-transport";
import { persistSupportGuestReplyToken } from "./guest-reply-portal";
import { normalizeSupportRecipientEmail } from "./guest-reply-token";
import {
  buildSupportIntakeCustomerBody,
  resolveSupportEmailDeliveryLocale,
} from "./email-copy";

type RpcClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

export type SupportIntakeEmailDispatchResult = {
  customerConfirmation: {
    attempted: boolean;
    emailStatus: string;
    deliveryStatus: string;
    providerMessageId: string | null;
    reason: string;
    guestReplyPath: string | null;
    guestTokenPersist: "persisted" | "core_not_applied" | "persist_failed" | "not_requested";
  };
  adminNotification: {
    attempted: boolean;
    recipientCount: number;
    emailStatus: string;
    deliveryStatus: string;
    providerMessageId: string | null;
    reason: string;
  };
};

function resolveSupportAdminNotifyEmails(): string[] {
  return parseConfiguredNotifyEmails(
    process.env.CSP_ADMIN_NOTIFY_EMAILS ??
      process.env.GP_SELLER_ADMIN_NOTIFY_EMAILS ??
      process.env.SUPPORT_ADMIN_NOTIFY_EMAILS,
  );
}

/**
 * After ticket create succeeds, attempt customer confirmation + admin notify.
 * Failures never roll back ticket creation.
 */
export async function dispatchSupportIntakeEmails(input: {
  ticketId: string;
  ticketNumber: string;
  contactEmail?: string | null;
  contactName?: string | null;
  subject?: string | null;
  locale?: string | null;
  /** Service-role client required to persist guest-reply token hashes. */
  rpc?: RpcClient;
}): Promise<SupportIntakeEmailDispatchResult> {
  const customerEmail = normalizeSupportRecipientEmail(input.contactEmail ?? "");
  const locale = resolveSupportEmailDeliveryLocale(input.locale);
  const subjectLine = (input.subject ?? "").trim().slice(0, 160);

  let customerConfirmation: SupportIntakeEmailDispatchResult["customerConfirmation"] = {
    attempted: false,
    emailStatus: "not_attempted",
    deliveryStatus: "inbox_only",
    providerMessageId: null,
    reason: "no_customer_email",
    guestReplyPath: null,
    guestTokenPersist: "not_requested",
  };

  if (customerEmail) {
    const name = (input.contactName ?? "").trim().slice(0, 120);
    const body = buildSupportIntakeCustomerBody({
      locale,
      name,
      ticketNumber: input.ticketNumber,
      subject: subjectLine,
    });
    if (!body) {
      customerConfirmation = {
        attempted: true,
        emailStatus: "failed",
        deliveryStatus: "failed",
        providerMessageId: null,
        reason: "missing_locale_copy",
        guestReplyPath: null,
        guestTokenPersist: "not_requested",
      };
    } else {
      const result = await sendSupportTransactionalEmail({
        templateKey: "case-created-to-customer",
        ticketId: input.ticketId,
        ticketNumber: input.ticketNumber,
        recipientEmail: customerEmail,
        recipientName: name || null,
        bodyText: body,
        idempotencyKey: `support-case-created:${input.ticketId}`,
        includeGuestReplyToken: true,
        locale,
      });

      let guestTokenPersist: SupportIntakeEmailDispatchResult["customerConfirmation"]["guestTokenPersist"] =
        "not_requested";
      if (result.guestTokenRecord) {
        const persisted = await persistSupportGuestReplyToken({
          tokenHash: result.guestTokenRecord.tokenHash,
          ticketId: result.guestTokenRecord.ticketId,
          recipientEmailNormalized: result.guestTokenRecord.recipientEmailNormalized,
          expiresAtIso: result.guestTokenRecord.expiresAtIso,
          locale,
          rpc: input.rpc,
        });
        guestTokenPersist = persisted.ok
          ? "persisted"
          : persisted.reason === "core_not_applied"
            ? "core_not_applied"
            : "persist_failed";
      }

      customerConfirmation = {
        attempted: true,
        emailStatus: result.emailStatus,
        deliveryStatus: result.deliveryStatus,
        providerMessageId: result.providerMessageId,
        reason: result.reason,
        guestReplyPath: result.guestReplyPath,
        guestTokenPersist,
      };
    }
  }

  const admins = resolveSupportAdminNotifyEmails();
  let adminNotification: SupportIntakeEmailDispatchResult["adminNotification"] = {
    attempted: false,
    recipientCount: 0,
    emailStatus: "not_attempted",
    deliveryStatus: "inbox_only",
    providerMessageId: null,
    reason: admins.length === 0 ? "no_recipients" : "not_attempted",
  };

  if (admins.length > 0) {
    const adminBody = [
      `New support request ${input.ticketNumber}.`,
      subjectLine ? `Subject: ${subjectLine}` : null,
      customerEmail ? `Visitor: ${customerEmail}` : null,
      "",
      "Open Platform Support to reply. The visitor receives email only when a public reply is sent.",
    ]
      .filter((line) => line !== null)
      .join("\n");

    // One primary admin send (first recipient) with idempotency; additional
    // recipients get distinct keys to avoid silent multi-send collisions.
    let worstStatus = "sent";
    let worstDelivery = "sent";
    let lastProvider: string | null = null;
    let lastReason = "ok";
    for (const to of admins.slice(0, 10)) {
      const result = await sendSupportTransactionalEmail({
        templateKey: "new-case-to-support",
        ticketId: input.ticketId,
        ticketNumber: input.ticketNumber,
        recipientEmail: to,
        bodyText: adminBody,
        idempotencyKey: `support-new-case-admin:${input.ticketId}:${to}`,
        includeGuestReplyToken: false,
        locale: "en",
      });
      lastProvider = result.providerMessageId;
      lastReason = result.reason;
      if (result.emailStatus !== "sent" && result.emailStatus !== "queued") {
        worstStatus = result.emailStatus;
        worstDelivery = result.deliveryStatus;
      }
    }
    adminNotification = {
      attempted: true,
      recipientCount: Math.min(admins.length, 10),
      emailStatus: worstStatus,
      deliveryStatus: worstDelivery,
      providerMessageId: lastProvider,
      reason: lastReason,
    };
  }

  return { customerConfirmation, adminNotification };
}
