/**
 * Shared email transport readiness snapshot (read-only).
 * Never flips flags. Never calls Resend with secrets logged.
 */

import {
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  SHARED_SYSTEM_EMAIL_EVENTS,
  prepareSharedSystemEmailEvent,
} from "@/lib/communication/shared-system-email-events";
import { enqueueSystemEmailOutbox } from "@/lib/communication/system-email-outbox";
import { AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED, AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED } from "@/lib/communication/aipify-newsletter";
import { SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST } from "./transport-allowlist";
import { MARKETING_FOOTER_POLICY_ACTIVATED } from "./marketing-footer-policy";
import { BOUNDED_TEST_SEND_ACTIVATED, BOUNDED_TEST_APPROVED_RECIPIENT } from "./bounded-test-send";
import { EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED } from "./email-salepartner-track-persistence";
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  isResendApiKeyConfigured,
} from "./resend-preflight";
import {
  isOwnerResendDnsAndKeyEvidenceComplete,
  OWNER_RESEND_VERIFICATION,
} from "./owner-verification-evidence";
import { renderAipifySystemEmailFooter, transactionalEmailFooterEligibility } from "@/lib/aipify-product-attribution/email-system-footer";

export type TransportReadinessSnapshot = {
  generatedAtIso: string;
  ownerEvidenceComplete: boolean;
  localProcessHasResendKey: boolean;
  senderFrom: typeof AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT;
  transportMasterAllowed: false | true;
  allowlistedEvents: readonly string[];
  catalogEvents: readonly string[];
  sampleOutboxState: string;
  sampleOutboxGateReason: string | undefined;
  footerLocalesSmoke: string[];
  recruitTrackPath: string;
  flags: Record<string, boolean | null>;
  webhookNote: string;
  remainingOwnerTokens: string[];
  nextAction: string;
};

export function getSharedEmailTransportReadiness(): TransportReadinessSnapshot {
  const draft = prepareSharedSystemEmailEvent({
    event: "support_public_reply",
    locale: "en",
    tenantBrandKey: "tenant",
    recipientRef: "opaque-readiness-ref",
    correlationId: "readiness-probe",
  });
  const outbox = enqueueSystemEmailOutbox(draft);

  const footerLocalesSmoke = ["en", "no", "sv", "da", "pl", "uk", "es"].map((locale) => {
    const f = renderAipifySystemEmailFooter({
      locale,
      eligibility: transactionalEmailFooterEligibility(),
      module: "system_email",
      contentKey: "readiness",
    });
    return `${locale}:${f.marketingCtaIncluded ? "cta" : "neutral"}`;
  });

  return {
    generatedAtIso: new Date().toISOString(),
    ownerEvidenceComplete: isOwnerResendDnsAndKeyEvidenceComplete(),
    localProcessHasResendKey: isResendApiKeyConfigured(),
    senderFrom: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
    transportMasterAllowed: SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
    allowlistedEvents: SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST,
    catalogEvents: SHARED_SYSTEM_EMAIL_EVENTS,
    sampleOutboxState: outbox.state,
    sampleOutboxGateReason: outbox.gateReason,
    footerLocalesSmoke,
    recruitTrackPath: draft.tracking.recruitTrackPath,
    flags: {
      MARKETING_FOOTER_POLICY_ACTIVATED,
      SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
      BOUNDED_TEST_SEND_ACTIVATED,
      boundedRecipientConfigured: BOUNDED_TEST_APPROVED_RECIPIENT != null,
      EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED,
      AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
      AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
      ownerAuthorizesLiveSend: OWNER_RESEND_VERIFICATION.authorizesLiveSend,
    },
    webhookNote:
      "CSP inbound uses RESEND_WEBHOOK_SECRET (Svix). Shared system outbound delivery webhooks are not a separate Agent 3 sink yet — use Resend dashboard + bounded inbox headers for first delivery proof.",
    remainingOwnerTokens: [
      "YES_V22_MARKETING_FOOTER_POLICY",
      "YES_V22_SHARED_SYSTEM_EMAIL_TRANSPORT",
      "YES_V22_BOUNDED_TEST_SEND:<exact-recipient>",
      "YES_V22_EMAIL_SALEPARTNER_TRACK_PERSISTENCE",
      "YES_V22_PRODUCTION_E2E_SESSION",
      "YES_V22_NEWSLETTER_AUDIENCE_TEMPLATE_ONLY",
      // schedule stays OFF until separate token after successful testing
      "YES_V22_NEWSLETTER_SCHEDULE_ACTIVATION",
    ],
    nextAction:
      "Owner replies YES_V22_SHARED_SYSTEM_EMAIL_TRANSPORT then YES_V22_BOUNDED_TEST_SEND:<email> (optional YES_V22_MARKETING_FOOTER_POLICY if CTA desired on test).",
  };
}
