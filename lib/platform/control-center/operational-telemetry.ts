/**
 * Control Center operational telemetry read model (Agent 3).
 * Aggregates authorized contracts only — never invents spend, uptime, or job counts.
 */

import { DOMAIN_AUTOMATION_HANDLERS } from "@/lib/communication/domain-automation-registry";
import { OPERATIONAL_EVENT_CATALOG } from "@/lib/communication/operational-monitoring/events";
import {
  OPERATIONAL_COOLDOWN_MINUTES,
  OPERATIONAL_MAX_ALERTS_PER_WINDOW,
  OPERATIONAL_RATE_CONTROLS_VERSION,
} from "@/lib/communication/operational-monitoring/rate-controls";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";
import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
} from "@/lib/aipify-connect/types";
import { SUPPORT_EMAIL_TRANSPORT_ENABLED } from "@/lib/support-intake/types";
import { SUPPORT_EMAIL_DELIVERY_LIVE } from "@/lib/platform-portal/support-center/email-notify-contract";
import { buildMasterEngineInventoryViewModel } from "@/lib/platform/master-engine-inventory";
import {
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
} from "@/lib/communication/aipify-newsletter";
import { EMAIL_STUDIO_TEST_SEND_ACTIVATED } from "@/lib/email-studio/types";

export const OPERATIONAL_TELEMETRY_VERSION = "1.0.0" as const;

export type OperationalTelemetryServiceRow = {
  id: string;
  observation: "verified" | "partial" | "unverified" | "off" | "not_applicable";
  note: string;
};

export type OperationalTelemetryCostRow = {
  source: string;
  period: "unknown";
  currency: null;
  actualSpendVerified: false;
  actualSpend: null;
  budgetVerified: false;
  budget: null;
  estimateLabelled: true;
};

export type OperationalTelemetryBundle = {
  version: typeof OPERATIONAL_TELEMETRY_VERSION;
  generatedAtIso: string;
  services: readonly OperationalTelemetryServiceRow[];
  robots: {
    activated: false;
    lastRunVerified: false;
    lastRunAt: null;
    jobCountVerified: false;
    deadLetterCountVerified: false;
    connectDurableVerified: boolean;
  };
  costs: OperationalTelemetryCostRow;
  rateControls: {
    version: typeof OPERATIONAL_RATE_CONTROLS_VERSION;
    cooldownMinutes: typeof OPERATIONAL_COOLDOWN_MINUTES;
    maxPerWindow: typeof OPERATIONAL_MAX_ALERTS_PER_WINDOW;
  };
  automationHandlerCount: number;
  operationalCatalogSize: number;
  engineInventorySize: number;
  liveCountsVerified: false;
};

export function buildOperationalTelemetryBundle(): OperationalTelemetryBundle {
  const inventory = buildMasterEngineInventoryViewModel();
  return {
    version: OPERATIONAL_TELEMETRY_VERSION,
    generatedAtIso: new Date().toISOString(),
    services: [
      {
        id: "auth",
        observation: "partial",
        note: "A2 owns auth/OTP runtime; Control Center does not invent uptime.",
      },
      {
        id: "database",
        observation: "unverified",
        note: "No authorized Core health probe in this bundle.",
      },
      {
        id: "email",
        observation:
          SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED || EMAIL_STUDIO_TEST_SEND_ACTIVATED
            ? "partial"
            : SUPPORT_EMAIL_TRANSPORT_ENABLED
              ? "partial"
              : "off",
        note: SUPPORT_EMAIL_DELIVERY_LIVE
          ? "Support delivery flag live — provider send still separately gated."
          : "Provider send disarmed; transport flags reported honestly.",
      },
      {
        id: "payments",
        observation: "not_applicable",
        note: "A1 finance snapshot authoritative — not duplicated here.",
      },
      {
        id: "jobs",
        observation: CONNECT_ROBOTS_ACTIVATED ? "partial" : "off",
        note: "Workers remain off until owner YES.",
      },
      {
        id: "storage",
        observation: "unverified",
        note: "No invented storage health.",
      },
      {
        id: "marketplace",
        observation: "unverified",
        note: "Skill marketplace governance separate.",
      },
      {
        id: "notifications",
        observation: "partial",
        note: "Presence/notification contracts exist; live counters unverified.",
      },
      {
        id: "newsletter",
        observation:
          AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED || AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED
            ? "partial"
            : "off",
        note: "Schedule and transport remain disarmed.",
      },
    ],
    robots: {
      activated: false,
      lastRunVerified: false,
      lastRunAt: null,
      jobCountVerified: false,
      deadLetterCountVerified: false,
      connectDurableVerified: CONNECT_DURABLE_PERSISTENCE_VERIFIED === true,
    },
    costs: {
      source: "a2_metering_contract_pending_live",
      period: "unknown",
      currency: null,
      actualSpendVerified: false,
      actualSpend: null,
      budgetVerified: false,
      budget: null,
      estimateLabelled: true,
    },
    rateControls: {
      version: OPERATIONAL_RATE_CONTROLS_VERSION,
      cooldownMinutes: OPERATIONAL_COOLDOWN_MINUTES,
      maxPerWindow: OPERATIONAL_MAX_ALERTS_PER_WINDOW,
    },
    automationHandlerCount: DOMAIN_AUTOMATION_HANDLERS.length,
    operationalCatalogSize: OPERATIONAL_EVENT_CATALOG.length,
    engineInventorySize: inventory.engines.length,
    liveCountsVerified: false,
  };
}
