/**
 * Communication matrix verification checklist (V22).
 * Read-only contract — records evidence requirements, not fabricated PASS.
 */

import { COMMUNICATION_MATRIX } from "@/lib/communication/communication-matrix";
import { SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED } from "@/lib/communication/shared-system-email-events";
import { AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED, AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED } from "@/lib/communication/aipify-newsletter";
import { MARKETING_FOOTER_POLICY_ACTIVATED } from "./marketing-footer-policy";
import { BOUNDED_TEST_SEND_ACTIVATED } from "./bounded-test-send";
import { EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED } from "./email-salepartner-track-persistence";

export type MatrixVerificationStatus = "pass" | "fail" | "blocked" | "not_run";

export type MatrixVerificationRow = {
  id: string;
  direction: string;
  check: string;
  status: MatrixVerificationStatus;
  evidence: string;
};

export function buildMatrixVerificationSnapshot(input?: {
  /** Owner-supplied: Production HTTP observed for /r/email-salepartner (e.g. 302 vs 403). */
  trackHttpStatus?: number | null;
  /** Owner-supplied: Resend DNS preflight ready flag. */
  resendReady?: boolean;
}): {
  generatedAtIso: string;
  directionsPresent: string[];
  rows: MatrixVerificationRow[];
  activationFlags: Record<string, boolean>;
  remainingOwnerApprovals: string[];
} {
  const trackStatus = input?.trackHttpStatus ?? null;
  const resendReady = input?.resendReady === true;

  const rows: MatrixVerificationRow[] = [
    {
      id: "matrix_directions",
      direction: "A-F",
      check: "All six communication directions mapped",
      status: COMMUNICATION_MATRIX.length === 6 ? "pass" : "fail",
      evidence: `lib/communication/communication-matrix.ts count=${COMMUNICATION_MATRIX.length}`,
    },
    {
      id: "platform_app",
      direction: "A/B",
      check: "Platform ↔ APP customers plane documented; Support/VoC email gated",
      status: "blocked",
      evidence: "Transport OFF; owner E2E session required for reply persistence proof",
    },
    {
      id: "platform_growth_partners",
      direction: "C",
      check: "Platform ↔ Growth Partners email renderer + footer wired",
      status: "pass",
      evidence: "lib/partner-communications-email/render-html.ts uses system footer",
    },
    {
      id: "merchant_sellers",
      direction: "D",
      check: "Merchant Sales Partner ↔ own sellers templates use gated footer",
      status: "pass",
      evidence: "lib/sales-partner-commercial-product/email-templates.ts marketingEligible default false",
    },
    {
      id: "locale_footer",
      direction: "shared",
      check: "Registered locale + approved footer renderer available",
      status: "pass",
      evidence: "email-system-footer.ts locales en/no/sv/da/pl/uk/es; policy gate OFF",
    },
    {
      id: "recruitment_track_code",
      direction: "shared",
      check: "Canonical track route in codebase",
      status: "pass",
      evidence: "app/r/email-salepartner/route.ts → growth-partners#apply",
    },
    {
      id: "recruitment_track_live_http",
      direction: "shared",
      check: "Production HTTP 302 for /r/email-salepartner",
      status:
        trackStatus === 302
          ? "pass"
          : trackStatus == null
            ? "blocked"
            : "fail",
      evidence:
        trackStatus == null
          ? "Agent host observed 403 (likely deployment protection); owner browser/session required"
          : `HTTP ${trackStatus}`,
    },
    {
      id: "delivery_evidence",
      direction: "shared",
      check: "Provider acceptance evidence for system email",
      status: "blocked",
      evidence: "No authorized send; Resend DNS/SPF include gap until owner confirms",
    },
    {
      id: "tenant_isolation",
      direction: "F",
      check: "Support vs seller vs Growth Partner planes separated in contracts",
      status: "pass",
      evidence: "communication-matrix F + direct-message-planes",
    },
    {
      id: "duplicate_prevention",
      direction: "shared",
      check: "Idempotency keys on shared drafts + newsletter occurrence keys",
      status: "pass",
      evidence: "prepareSharedSystemEmailEvent idempotencyKey; newsletter occurrenceKey",
    },
    {
      id: "resend_dns",
      direction: "shared",
      check: "SPF/DKIM/DMARC preflight ready for transport",
      status: resendReady ? "pass" : "fail",
      evidence: resendReady
        ? "preflight ready (send SPF+MX+DKIM; apex SPF preserved)"
        : "See AIPIFY_AGENT_3_EMAIL_TRANSPORT_DNS_COMPLETION — DNS likely OK; confirm Resend Verified + API key on both Vercel aliases",
    },
  ];

  const remainingOwnerApprovals = [
    "YES_V22_MARKETING_FOOTER_POLICY",
    "YES_V22_RESEND_SENDER_DNS_CONFIRM",
    "YES_V22_SHARED_SYSTEM_EMAIL_TRANSPORT",
    "YES_V22_BOUNDED_TEST_SEND:<exact-recipient>",
    "YES_V22_EMAIL_SALEPARTNER_TRACK_PERSISTENCE",
    "YES_V22_PRODUCTION_E2E_SESSION",
    "YES_V22_NEWSLETTER_AUDIENCE_TEMPLATE_SCHEDULE",
  ];

  return {
    generatedAtIso: new Date().toISOString(),
    directionsPresent: COMMUNICATION_MATRIX.map((r) => r.direction),
    rows,
    activationFlags: {
      MARKETING_FOOTER_POLICY_ACTIVATED,
      SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
      BOUNDED_TEST_SEND_ACTIVATED,
      EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED,
      AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
      AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
    },
    remainingOwnerApprovals,
  };
}
