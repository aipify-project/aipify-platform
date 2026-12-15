import type { Translator } from "@/lib/i18n/translate";
import type { ControlCenterTab } from "./tabs";

export type EnterpriseControlCenterLabels = {
  title: string;
  subtitle: string;
  kompisHint: string;
  contractVersionLabel: string;
  generatedAtLabel: string;
  refresh: string;
  consolidationNote: string;
  unverified: string;
  tabs: Record<ControlCenterTab, string>;
  gatesTitle: string;
  gatesHint: string;
  gateArmed: string;
  gateDisarmed: string;
  robotsTitle: string;
  robotsHint: string;
  robotsStatus: string;
  robotsInactive: string;
  robotsUnknown: string;
  lastRun: string;
  jobCounts: string;
  deadLetter: string;
  deadLetterContract: string;
  routingNote: string;
  durableUnverified: string;
  workflowsTitle: string;
  workflowsHint: string;
  integrationsTitle: string;
  integrationsHint: string;
  healthTitle: string;
  healthHint: string;
  costsTitle: string;
  costsHint: string;
  budgetLabel: string;
  actualSpendLabel: string;
  permissionsTitle: string;
  permissionsHint: string;
  activityTitle: string;
  activityHint: string;
  catalogSize: string;
  liveCountsUnverified: string;
  linksTitle: string;
  opsLinksTitle: string;
  enginesHint: string;
  telemetryGapsTitle: string;
  privilegedUnavailable: string;
  flowColumn: string;
  intentColumn: string;
  sourceColumn: string;
  sendGateColumn: string;
  sendDisarmed: string;
};

export function buildEnterpriseControlCenterLabels(t: Translator): EnterpriseControlCenterLabels {
  const p = "platform.controlCenter";
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    kompisHint: t(`${p}.kompisHint`),
    contractVersionLabel: t(`${p}.contractVersionLabel`),
    generatedAtLabel: t(`${p}.generatedAtLabel`),
    refresh: t(`${p}.refresh`),
    consolidationNote: t(`${p}.consolidationNote`),
    unverified: t(`${p}.robotHealth.unverified`),
    tabs: {
      engines: t(`${p}.tabs.engines`),
      robots: t(`${p}.tabs.robots`),
      workflows: t(`${p}.tabs.workflows`),
      integrations: t(`${p}.tabs.integrations`),
      health: t(`${p}.tabs.health`),
      costs: t(`${p}.tabs.costs`),
      permissions: t(`${p}.tabs.permissions`),
      activity: t(`${p}.tabs.activity`),
    },
    gatesTitle: t(`${p}.gatesTitle`),
    gatesHint: t(`${p}.gatesHint`),
    gateArmed: t(`${p}.gateArmed`),
    gateDisarmed: t(`${p}.gateDisarmed`),
    robotsTitle: t(`${p}.robotHealth.title`),
    robotsHint: t(`${p}.robotHealth.hint`),
    robotsStatus: t(`${p}.robotHealth.statusLabel`),
    robotsInactive: t(`${p}.robotHealth.statusInactive`),
    robotsUnknown: t(`${p}.robotHealth.statusUnknown`),
    lastRun: t(`${p}.robotHealth.lastRunLabel`),
    jobCounts: t(`${p}.robotHealth.jobCountsLabel`),
    deadLetter: t(`${p}.robotHealth.deadLetterLabel`),
    deadLetterContract: t(`${p}.robotHealth.deadLetterContractOnly`),
    routingNote: t(`${p}.robotHealth.routingNote`),
    durableUnverified: t(`${p}.robotHealth.durableUnverified`),
    workflowsTitle: t(`${p}.workflows.title`),
    workflowsHint: t(`${p}.workflows.hint`),
    integrationsTitle: t(`${p}.integrations.title`),
    integrationsHint: t(`${p}.integrations.hint`),
    healthTitle: t(`${p}.health.title`),
    healthHint: t(`${p}.health.hint`),
    costsTitle: t(`${p}.costs.title`),
    costsHint: t(`${p}.costs.hint`),
    budgetLabel: t(`${p}.costs.budget`),
    actualSpendLabel: t(`${p}.costs.actual`),
    permissionsTitle: t(`${p}.privileged.title`),
    permissionsHint: t(`${p}.privileged.hint`),
    activityTitle: t(`${p}.activity.title`),
    activityHint: t(`${p}.activity.hint`),
    catalogSize: t(`${p}.activity.catalogSize`),
    liveCountsUnverified: t(`${p}.activity.liveCountsUnverified`),
    linksTitle: t(`${p}.linksTitle`),
    opsLinksTitle: t(`${p}.opsLinksTitle`),
    enginesHint: t(`${p}.inventoryHint`),
    telemetryGapsTitle: t(`${p}.telemetryGapsTitle`),
    privilegedUnavailable: t(`${p}.privileged.unavailable`),
    flowColumn: t(`${p}.workflows.flow`),
    intentColumn: t(`${p}.workflows.intent`),
    sourceColumn: t(`${p}.workflows.source`),
    sendGateColumn: t(`${p}.workflows.sendGate`),
    sendDisarmed: t(`${p}.workflows.sendDisarmed`),
  };
}
