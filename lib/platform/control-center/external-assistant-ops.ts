/**
 * External assistant operations visibility (Agent 3).
 * Coordinates A2/A5 contracts — no parallel MCP/OAuth/knowledge engine.
 */

import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_ROBOT_CAPABILITIES,
} from "@/lib/aipify-connect/types";

export const EXTERNAL_ASSISTANT_OPS_VERSION = "1.0.0" as const;

export type ExternalAssistantConnectionRow = {
  id: string;
  providerFamily: "openai_compatible" | "aipify_managed" | "oauth_connect";
  oauthStatus: "not_connected" | "pending" | "connected" | "revoked" | "unknown";
  scopedCapabilities: readonly string[];
  requestCountVerified: false;
  requestCount: null;
  failureCountVerified: false;
  failureCount: null;
  costVerified: false;
  costUnits: null;
  revocationAvailable: true;
  auditRequired: true;
  owner: "A2" | "A5";
  note: string;
};

export type ExternalAssistantOpsBundle = {
  version: typeof EXTERNAL_ASSISTANT_OPS_VERSION;
  generatedAtIso: string;
  connections: readonly ExternalAssistantConnectionRow[];
  connectRobotsActivated: false;
  durablePersistenceVerified: boolean;
  parallelMcpForbidden: true;
  parallelOauthSystemForbidden: true;
  liveMetricsVerified: false;
};

/**
 * Read-only ops snapshot from sealed contracts — never invents request/cost counts.
 */
export function buildExternalAssistantOpsBundle(): ExternalAssistantOpsBundle {
  return {
    version: EXTERNAL_ASSISTANT_OPS_VERSION,
    generatedAtIso: new Date().toISOString(),
    connections: [
      {
        id: "kompis_operator_openai_compatible",
        providerFamily: "openai_compatible",
        oauthStatus: "unknown",
        scopedCapabilities: ["email_draft", "faq_lookup", "grounded_completion"],
        requestCountVerified: false,
        requestCount: null,
        failureCountVerified: false,
        failureCount: null,
        costVerified: false,
        costUnits: null,
        revocationAvailable: true,
        auditRequired: true,
        owner: "A2",
        note: "A2 owns Kompis operator routing/metering; A3 shows operational visibility only.",
      },
      {
        id: "aipify_connect_oauth",
        providerFamily: "oauth_connect",
        oauthStatus: CONNECT_ROBOTS_ACTIVATED ? "connected" : "not_connected",
        scopedCapabilities: [...CONNECT_ROBOT_CAPABILITIES],
        requestCountVerified: false,
        requestCount: null,
        failureCountVerified: false,
        failureCount: null,
        costVerified: false,
        costUnits: null,
        revocationAvailable: true,
        auditRequired: true,
        owner: "A5",
        note: "Connect OAuth/status owned by A5; robots remain off until YES.",
      },
    ],
    connectRobotsActivated: false,
    durablePersistenceVerified: CONNECT_DURABLE_PERSISTENCE_VERIFIED,
    parallelMcpForbidden: true,
    parallelOauthSystemForbidden: true,
    liveMetricsVerified: false,
  };
}
