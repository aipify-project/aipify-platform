/**
 * Engine drill-down evidence for Control Center (Agent 3 V6).
 * Missing source → unavailable — never healthy/zero fiction.
 */

import type { MasterEngineInventoryDisplayRow } from "@/lib/platform/master-engine-inventory";
import type { OperationalTelemetryServiceRow } from "./operational-telemetry";
import type { RemediationAction } from "./remediation";

export const ENGINE_DRILLDOWN_VERSION = "1.0.0" as const;

export type EngineEvidenceState =
  | "verified"
  | "partial"
  | "unavailable"
  | "stale"
  | "off";

export type EngineDrilldown = {
  engineId: string;
  title: string;
  ownerLayer: string;
  healthClass: string;
  evidenceState: EngineEvidenceState;
  evidenceSource: string;
  generatedAtIso: string | null;
  correlationNote: string;
  deepLinks: readonly { href: string; labelKey: string }[];
  remediationIds: readonly string[];
};

function mapHealthToEvidence(
  healthClass: string,
  runtimeEvidence?: string,
): EngineEvidenceState {
  if (runtimeEvidence === "verified") return "verified";
  if (runtimeEvidence === "partial") return "partial";
  if (runtimeEvidence === "off") return "off";
  if (runtimeEvidence === "unverified" || runtimeEvidence === "unknown") {
    return "unavailable";
  }
  if (healthClass === "inactive") return "off";
  if (healthClass === "unknown") return "unavailable";
  return "unavailable";
}

export function buildEngineDrilldown(input: {
  engine: MasterEngineInventoryDisplayRow;
  telemetry?: OperationalTelemetryServiceRow | null;
  remediation: readonly RemediationAction[];
  inventoryGeneratedAt: string | null;
}): EngineDrilldown {
  const { engine, telemetry, remediation, inventoryGeneratedAt } = input;
  const evidenceState = mapHealthToEvidence(
    engine.healthClass,
    engine.runtimeEvidence ?? telemetry?.observation,
  );

  const deepLinks: { href: string; labelKey: string }[] = [
    { href: "/platform/control-center?tab=health", labelKey: "health" },
    { href: "/platform/control-center?tab=integrations", labelKey: "integrations" },
    { href: "/platform/communications", labelKey: "communications" },
  ];

  if (engine.id.includes("support") || engine.id.includes("communication")) {
    deepLinks.push({ href: "/platform/support", labelKey: "support" });
  }
  if (engine.id.includes("connect")) {
    deepLinks.push({ href: "/platform/control-center?tab=integrations", labelKey: "connect" });
  }

  const remediationIds = remediation
    .filter((r) => r.serviceId === telemetry?.id || r.id.includes(engine.id.split(".")[0] ?? ""))
    .map((r) => r.id)
    .slice(0, 6);

  return {
    engineId: engine.id,
    title: engine.title,
    ownerLayer: engine.ownerLayer,
    healthClass: engine.healthClass,
    evidenceState,
    evidenceSource: telemetry?.note ?? engine.runtimeEvidence ?? "inventory_projection",
    generatedAtIso: inventoryGeneratedAt,
    correlationNote:
      evidenceState === "unavailable" || evidenceState === "stale"
        ? "Source missing or unverified — not reported as healthy or zero."
        : "Evidence class bound to inventory/telemetry observation.",
    deepLinks,
    remediationIds,
  };
}
