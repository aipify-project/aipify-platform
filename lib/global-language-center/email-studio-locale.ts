/**
 * Y6 — Email Studio + Support locale contracts.
 * EMAIL_SEND=NO — resolution only; transport remains gated by Email Studio gates.
 */

import { gateEmailStudioTestSend } from "@/lib/email-studio/gates";
import { resolveEmailRecipientLocale, type EmailLocalePriorityInput } from "./email-locale";
import { previewBilingualSupportMessage } from "./bilingual-support";

export type EmailStudioLocalePlan = {
  recipientLocaleId: string;
  source: ReturnType<typeof resolveEmailRecipientLocale>["source"];
  rejectedSenderUiLocale: boolean;
  testSendAllowed: false;
  transportNote: string;
};

export function planEmailStudioLocale(
  input: EmailLocalePriorityInput,
): EmailStudioLocalePlan {
  const resolved = resolveEmailRecipientLocale(input);
  const testGate = gateEmailStudioTestSend();
  return {
    recipientLocaleId: resolved.localeId,
    source: resolved.source,
    rejectedSenderUiLocale: resolved.rejectedSenderUiLocale,
    testSendAllowed: false,
    transportNote: testGate.allowed
      ? "transport_gate_open_but_language_center_still_blocks_send"
      : `email_studio_gate_${testGate.reason}`,
  };
}

export function planSupportReplyLocales(input: {
  originalText: string;
  staffUiLocale: string;
  recipientPreferredLocale?: string | null;
  organizationDefaultLocale?: string | null;
}) {
  const preview = previewBilingualSupportMessage(input);
  const emailPlan = planEmailStudioLocale({
    recipientPreferredLocale: input.recipientPreferredLocale,
    organizationDefaultLocale: input.organizationDefaultLocale,
    senderUiLocale: input.staffUiLocale,
  });
  return {
    preview,
    emailPlan,
    sendAllowed: false as const,
  };
}
