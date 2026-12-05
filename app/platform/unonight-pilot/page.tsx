import { UnonightPilotHealthPanel } from "@/components/platform/unonight-pilot";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { PlatformDriftHubShell } from "@/components/platform/drift/PlatformDriftHubShell";
import { DRIFT_OPERATIONS_HUB_ID } from "@/lib/platform/drift-hub";

export default async function PlatformUnonightPilotPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const ns = "platform.unonightPilot621";
  const pa = `${ns}.protectedActions`;

  function actionCopy(id: string) {
    return {
      title: t(`${pa}.actions.${id}.title`),
      currentState: t(`${pa}.actions.${id}.currentState`),
      expectedState: t(`${pa}.actions.${id}.expectedState`),
      consequences: t(`${pa}.actions.${id}.consequences`),
      confirmLabel: t(`${pa}.actions.${id}.confirmLabel`),
    };
  }

  return (
    <PlatformDriftHubShell hub={DRIFT_OPERATIONS_HUB_ID}>
      <UnonightPilotHealthPanel
        labels={{
          title: t(`${ns}.title`),
          subtitle: t(`${ns}.subtitle`),
          loading: t(`${ns}.loading`),
          healthState: t(`${ns}.healthState`),
          killSwitch: t(`${ns}.killSwitch`),
          killSwitchOn: t(`${ns}.killSwitchOn`),
          killSwitchOff: t(`${ns}.killSwitchOff`),
          readOnly: t(`${ns}.readOnly`),
          shadowMode: t(`${ns}.shadowMode`),
          dataSources: t(`${ns}.dataSources`),
          syncRuns: t(`${ns}.syncRuns`),
          discoveryReports: t(`${ns}.discoveryReports`),
          auditLogs: t(`${ns}.auditLogs`),
          shadowPrepared: t(`${ns}.shadowPrepared`),
          privacyNote: t(`${ns}.privacyNote`),
          enableDiscovery: t(`${ns}.enableDiscovery`),
          enableReadOnly: t(`${ns}.enableReadOnly`),
          enableShadowMode: t(`${ns}.enableShadowMode`),
          pause: t(`${ns}.pause`),
          disable: t(`${ns}.disable`),
          activateKillSwitch: t(`${ns}.activateKillSwitch`),
          deactivateKillSwitch: t(`${ns}.deactivateKillSwitch`),
          runDiscovery: t(`${ns}.runDiscovery`),
          runSync: t(`${ns}.runSync`),
          approveSource: t(`${ns}.approveSource`),
          externalConnectionNote: t(`${ns}.externalConnectionNote`),
          stoppedControlsNote: t(`${ns}.stoppedControlsNote`),
          toggleOn: t(`${ns}.toggleOn`),
          toggleOff: t(`${ns}.toggleOff`),
          emptySources: t(`${ns}.emptySources`),
          emptySyncRuns: t(`${ns}.emptySyncRuns`),
          emptyDiscovery: t(`${ns}.emptyDiscovery`),
          emptyAudit: t(`${ns}.emptyAudit`),
          actionSuccess: t(`${ns}.actionSuccess`),
          actionFailed: t(`${ns}.actionFailed`),
          confirmDialog: {
            organization: t("platform.protectedActionConfirm.organization"),
            environment: t("platform.protectedActionConfirm.environment"),
            currentState: t("platform.protectedActionConfirm.currentState"),
            expectedState: t("platform.protectedActionConfirm.expectedState"),
            consequences: t("platform.protectedActionConfirm.consequences"),
            requiredPermissions: t("platform.protectedActionConfirm.requiredPermissions"),
            working: t("platform.protectedActionConfirm.working"),
          },
          protectedActions: {
            cancel: t(`${pa}.cancel`),
            organizationFallback: t(`${pa}.organizationFallback`),
            environment: t(`${pa}.environment`),
            requiredPermissions: t(`${pa}.requiredPermissions`),
            requiredPermissionsCritical: t(`${pa}.requiredPermissionsCritical`),
            actions: {
              enable_discovery: actionCopy("enable_discovery"),
              enable_read_only: actionCopy("enable_read_only"),
              enable_shadow_mode: actionCopy("enable_shadow_mode"),
              pause: actionCopy("pause"),
              disable: actionCopy("disable"),
              kill_switch_on: actionCopy("kill_switch_on"),
              kill_switch_off: actionCopy("kill_switch_off"),
              run_discovery: actionCopy("run_discovery"),
              run_sync: actionCopy("run_sync"),
              approve_source: actionCopy("approve_source"),
            },
          },
          healthStates: {
            disabled: t(`${ns}.healthStates.disabled`),
            discovery: t(`${ns}.healthStates.discovery`),
            syncing: t(`${ns}.healthStates.syncing`),
            read_only_active: t(`${ns}.healthStates.read_only_active`),
            shadow_mode_active: t(`${ns}.healthStates.shadow_mode_active`),
            degraded: t(`${ns}.healthStates.degraded`),
            paused: t(`${ns}.healthStates.paused`),
            failed: t(`${ns}.healthStates.failed`),
          },
        }}
      />
    </PlatformDriftHubShell>
  );
}
