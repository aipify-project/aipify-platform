import type { Translator } from "@/lib/i18n/translate";
import type { MasterEngineInventoryLabels } from "./types";

const P = "platform.masterEngineInventory";

export function buildMasterEngineInventoryLabels(t: Translator): MasterEngineInventoryLabels {
  return {
    title: t(`${P}.title`),
    subtitle: t(`${P}.subtitle`),
    principle: t(`${P}.principle`),
    back: t(`${P}.back`),
    retry: t(`${P}.retry`),
    loadErrorTitle: t(`${P}.loadErrorTitle`),
    loadErrorMessage: t(`${P}.loadErrorMessage`),
    contractVersion: t(`${P}.contractVersion`),
    generatedAt: t(`${P}.generatedAt`),
    readOnlyNote: t(`${P}.readOnlyNote`),
    robotsInactiveNote: t(`${P}.robotsInactiveNote`),
    sections: {
      inventory: t(`${P}.sections.inventory`),
      opsLinks: t(`${P}.sections.opsLinks`),
      summary: t(`${P}.sections.summary`),
    },
    summary: {
      total: t(`${P}.summary.total`),
      healthy: t(`${P}.summary.healthy`),
      unknown: t(`${P}.summary.unknown`),
      inactive: t(`${P}.summary.inactive`),
      degraded: t(`${P}.summary.degraded`),
      error: t(`${P}.summary.error`),
    },
    columns: {
      engine: t(`${P}.columns.engine`),
      kind: t(`${P}.columns.kind`),
      layer: t(`${P}.columns.layer`),
      readiness: t(`${P}.columns.readiness`),
      evidence: t(`${P}.columns.evidence`),
      health: t(`${P}.columns.health`),
      cost: t(`${P}.columns.cost`),
      dependencies: t(`${P}.columns.dependencies`),
    },
    health: {
      unknown: t(`${P}.health.unknown`),
      healthy: t(`${P}.health.healthy`),
      degraded: t(`${P}.health.degraded`),
      paused: t(`${P}.health.paused`),
      inactive: t(`${P}.health.inactive`),
      error: t(`${P}.health.error`),
    },
    evidence: {
      verified: t(`${P}.evidence.verified`),
      partial: t(`${P}.evidence.partial`),
      unverified: t(`${P}.evidence.unverified`),
      unknown: t(`${P}.evidence.unknown`),
      off: t(`${P}.evidence.off`),
    },
    readiness: {
      contract_only: t(`${P}.readiness.contract_only`),
      configured: t(`${P}.readiness.configured`),
      enabled: t(`${P}.readiness.enabled`),
      paused: t(`${P}.readiness.paused`),
      deprecated: t(`${P}.readiness.deprecated`),
      unknown: t(`${P}.readiness.unknown`),
    },
    cost: {
      negligible: t(`${P}.cost.negligible`),
      low: t(`${P}.cost.low`),
      moderate: t(`${P}.cost.moderate`),
      high: t(`${P}.cost.high`),
      metered_external: t(`${P}.cost.metered_external`),
      unknown: t(`${P}.cost.unknown`),
    },
    kind: {
      ENGINE: t(`${P}.kind.ENGINE`),
      MODULE: t(`${P}.kind.MODULE`),
      CAPABILITY: t(`${P}.kind.CAPABILITY`),
      FUTURE: t(`${P}.kind.FUTURE`),
    },
    opsLinks: {
      languageCenter: t(`${P}.opsLinks.languageCenter`),
      emailStudio: t(`${P}.opsLinks.emailStudio`),
      platformHealth: t(`${P}.opsLinks.platformHealth`),
      communications: t(`${P}.opsLinks.communications`),
    },
    emptyTitle: t(`${P}.emptyTitle`),
    emptyBody: t(`${P}.emptyBody`),
  };
}
