/**
 * Email Studio + Language Center gap inventory (Agent 3 V4).
 * Read-only readiness; never arms transport or invents delivery.
 */

import {
  EMAIL_STUDIO_PERSISTENCE_ACTIVATED,
  EMAIL_STUDIO_PUBLISH_ACTIVATED,
  EMAIL_STUDIO_TEST_SEND_ACTIVATED,
  EMAIL_STUDIO_VARIABLES,
} from "./types";
import { gateEmailStudioTestSend } from "./gates";
import { CORE_LOCALES } from "@/lib/i18n/config";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

export const EMAIL_STUDIO_V4_GAP_INVENTORY_VERSION = "1.0.0" as const;

export type EmailStudioGapRow = {
  id: string;
  area: "email_studio" | "language_center" | "transport" | "footer" | "newsletter";
  status: "ready" | "partial" | "blocked" | "disarmed";
  evidence: string;
  ownerActionRequired: boolean;
};

export function buildEmailStudioV4GapInventory(): readonly EmailStudioGapRow[] {
  const testGate = gateEmailStudioTestSend();
  return [
    {
      id: "E01_original_immutable",
      area: "email_studio",
      status: "ready",
      evidence: "lib/email-studio — original vs draft vs active versioning",
      ownerActionRequired: false,
    },
    {
      id: "E02_draft_publish",
      area: "email_studio",
      status:
        EMAIL_STUDIO_PERSISTENCE_ACTIVATED && EMAIL_STUDIO_PUBLISH_ACTIVATED
          ? "ready"
          : "blocked",
      evidence: `persistence=${EMAIL_STUDIO_PERSISTENCE_ACTIVATED}; publish=${EMAIL_STUDIO_PUBLISH_ACTIVATED}`,
      ownerActionRequired: !(EMAIL_STUDIO_PERSISTENCE_ACTIVATED && EMAIL_STUDIO_PUBLISH_ACTIVATED),
    },
    {
      id: "E03_preview_modes",
      area: "email_studio",
      status: "ready",
      evidence: "lib/email-studio/preview.ts desktop/mobile/plain",
      ownerActionRequired: false,
    },
    {
      id: "E04_variables",
      area: "email_studio",
      status: EMAIL_STUDIO_VARIABLES.length > 0 ? "ready" : "blocked",
      evidence: `${EMAIL_STUDIO_VARIABLES.length} approved variables`,
      ownerActionRequired: false,
    },
    {
      id: "E05_locked_footer",
      area: "footer",
      status: "ready",
      evidence: "aipify_footer locked section + shared footer renderer",
      ownerActionRequired: false,
    },
    {
      id: "E06_test_send",
      area: "transport",
      status: testGate.allowed ? "ready" : "disarmed",
      evidence: EMAIL_STUDIO_TEST_SEND_ACTIVATED
        ? "test_send_flag_on"
        : "EMAIL_STUDIO_TEST_SEND_ACTIVATED=false",
      ownerActionRequired: !testGate.allowed,
    },
    {
      id: "E07_provider_send",
      area: "transport",
      status: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED ? "ready" : "disarmed",
      evidence: "SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED",
      ownerActionRequired: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED === false,
    },
    {
      id: "E08_core_locales",
      area: "language_center",
      status: CORE_LOCALES.length >= 6 ? "ready" : "partial",
      evidence: `CORE_LOCALES=${CORE_LOCALES.join(",")}`,
      ownerActionRequired: false,
    },
    {
      id: "E09_newsletter_schedule",
      area: "newsletter",
      status: "disarmed",
      evidence: "lib/communication/aipify-newsletter.ts — schedule not activated",
      ownerActionRequired: true,
    },
    {
      id: "E10_auth_locale_coordination",
      area: "language_center",
      status: "partial",
      evidence: "A2 owns OTP/auth templates; A3 coordinates copy only",
      ownerActionRequired: false,
    },
  ];
}

export function emailStudioTransportDisarmed(): boolean {
  return (
    EMAIL_STUDIO_TEST_SEND_ACTIVATED === false &&
    SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED === false
  );
}
