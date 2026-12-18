/**
 * After a customer/guest reply lands on a ticket, notify Support admins by email
 * when Support delivery gates are armed and recipients are configured.
 */

import "server-only";

import { sendSupportTransactionalEmail } from "./email-transport";
import {
  decideSupportInboundAdminNotify,
  resolveSupportInboundAdminEmails,
} from "./inbound-admin-notify";

export async function dispatchSupportInboundAdminEmail(input: {
  ticketId: string;
  ticketNumber: string;
  ticketStatus?: string | null;
  body: string;
  messageId: string;
}): Promise<{
  attempted: boolean;
  recipientCount: number;
  emailStatus: string;
  deliveryStatus: string;
  reason: string;
}> {
  const decision = decideSupportInboundAdminNotify({
    visibility: "customer_visible",
    ticketStatus: input.ticketStatus,
    body: input.body,
  });
  if (!decision.notify || !decision.email) {
    return {
      attempted: false,
      recipientCount: 0,
      emailStatus: "not_attempted",
      deliveryStatus: "inbox_only",
      reason: decision.notify ? "email_gate_off" : decision.reason,
    };
  }

  const admins = resolveSupportInboundAdminEmails();
  if (admins.length === 0) {
    return {
      attempted: false,
      recipientCount: 0,
      emailStatus: "not_attempted",
      deliveryStatus: "inbox_only",
      reason: "no_recipients",
    };
  }

  let worstStatus = "sent";
  let worstDelivery = "sent";
  let lastReason = "ok";
  for (const to of admins.slice(0, 10)) {
    const result = await sendSupportTransactionalEmail({
      templateKey: "new-customer-reply-to-support",
      ticketId: input.ticketId,
      ticketNumber: input.ticketNumber,
      recipientEmail: to,
      bodyText: [
        `Customer reply on ${input.ticketNumber}.`,
        "",
        input.body.trim().slice(0, 4000),
        "",
        "Open Platform Support to continue the conversation.",
      ].join("\n"),
      idempotencyKey: `support-customer-reply-admin:${input.messageId}:${to}`,
      includeGuestReplyToken: false,
      locale: "en",
    });
    lastReason = result.reason;
    if (result.emailStatus !== "sent" && result.emailStatus !== "queued") {
      worstStatus = result.emailStatus;
      worstDelivery = result.deliveryStatus;
    }
  }

  return {
    attempted: true,
    recipientCount: Math.min(admins.length, 10),
    emailStatus: worstStatus,
    deliveryStatus: worstDelivery,
    reason: lastReason,
  };
}
