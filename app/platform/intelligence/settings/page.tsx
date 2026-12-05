import PlatformIntelligenceSettingsPanel from "@/components/platform/PlatformIntelligenceSettingsPanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function IntelligenceSettingsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformIntelligenceSettingsPanel
      labels={{
        title: t("platform.intelligence.settings.title"),
        subtitle: t("platform.intelligence.settings.subtitle"),
        levels: {
          title: t("platform.intelligence.settings.levels.title"),
          internal: {
            title: t("platform.intelligence.settings.levels.internal.title"),
            description: t("platform.intelligence.settings.levels.internal.description"),
          },
          pilot: {
            title: t("platform.intelligence.settings.levels.pilot.title"),
            description: t("platform.intelligence.settings.levels.pilot.description"),
          },
          customer: {
            title: t("platform.intelligence.settings.levels.customer.title"),
            description: t("platform.intelligence.settings.levels.customer.description"),
          },
          enterprise: {
            title: t("platform.intelligence.settings.levels.enterprise.title"),
            description: t("platform.intelligence.settings.levels.enterprise.description"),
          },
          global: {
            title: t("platform.intelligence.settings.levels.global.title"),
            description: t("platform.intelligence.settings.levels.global.description"),
          },
        },
        privacy: {
          title: t("platform.intelligence.settings.privacy.title"),
          neverLearn: t("platform.intelligence.settings.privacy.neverLearn"),
          onlyLearn: t("platform.intelligence.settings.privacy.onlyLearn"),
          neverItems: [
            t("platform.intelligence.settings.privacy.neverItems.conversations"),
            t("platform.intelligence.settings.privacy.neverItems.names"),
            t("platform.intelligence.settings.privacy.neverItems.emails"),
            t("platform.intelligence.settings.privacy.neverItems.invoices"),
            t("platform.intelligence.settings.privacy.neverItems.files"),
            t("platform.intelligence.settings.privacy.neverItems.payments"),
            t("platform.intelligence.settings.privacy.neverItems.documents"),
          ],
          onlyItems: [
            t("platform.intelligence.settings.privacy.onlyItems.behaviour"),
            t("platform.intelligence.settings.privacy.onlyItems.performance"),
            t("platform.intelligence.settings.privacy.onlyItems.automation"),
            t("platform.intelligence.settings.privacy.onlyItems.errors"),
            t("platform.intelligence.settings.privacy.onlyItems.supportCategories"),
            t("platform.intelligence.settings.privacy.onlyItems.installationEvents"),
          ],
        },
        tenantIsolation: {
          title: t("platform.intelligence.settings.tenantIsolation.title"),
          description: t("platform.intelligence.settings.tenantIsolation.description"),
        },
        publicTrust: {
          title: t("platform.intelligence.settings.publicTrust.title"),
          description: t("platform.intelligence.settings.publicTrust.description"),
        },
        enforcement: {
          title: t("platform.intelligence.settings.enforcement.title"),
          summary: t("platform.intelligence.settings.enforcement.summary"),
          items: [
            t("platform.intelligence.settings.enforcement.items.adminGate"),
            t("platform.intelligence.settings.enforcement.items.reviewGate"),
            t("platform.intelligence.settings.enforcement.items.envScope"),
            t("platform.intelligence.settings.enforcement.items.noAutoPromote"),
          ],
          gapNote: t("platform.intelligence.settings.enforcement.gapNote"),
          statusTitle: t("platform.intelligence.settings.enforcement.statusTitle"),
          states: {
            enforced_in_core: t("platform.intelligence.settings.enforcement.states.enforced_in_core"),
            informational_ui_only: t(
              "platform.intelligence.settings.enforcement.states.informational_ui_only",
            ),
            pending_staging_yes: t(
              "platform.intelligence.settings.enforcement.states.pending_staging_yes",
            ),
            denied_by_design: t("platform.intelligence.settings.enforcement.states.denied_by_design"),
          },
          gateLabels: {
            settings_surface: t(
              "platform.intelligence.settings.enforcement.gateLabels.settings_surface",
            ),
            platform_admin_rpc_gate: t(
              "platform.intelligence.settings.enforcement.gateLabels.platform_admin_rpc_gate",
            ),
            human_review_audit_row: t(
              "platform.intelligence.settings.enforcement.gateLabels.human_review_audit_row",
            ),
            environment_type_scope: t(
              "platform.intelligence.settings.enforcement.gateLabels.environment_type_scope",
            ),
            auto_promote_to_global: t(
              "platform.intelligence.settings.enforcement.gateLabels.auto_promote_to_global",
            ),
            tenant_isolation_on_upsert: t(
              "platform.intelligence.settings.enforcement.gateLabels.tenant_isolation_on_upsert",
            ),
            customer_learning_consent_on_upsert: t(
              "platform.intelligence.settings.enforcement.gateLabels.customer_learning_consent_on_upsert",
            ),
            reject_archived_promote_block: t(
              "platform.intelligence.settings.enforcement.gateLabels.reject_archived_promote_block",
            ),
            metadata_only_promote_payload: t(
              "platform.intelligence.settings.enforcement.gateLabels.metadata_only_promote_payload",
            ),
            enterprise_maps_to_tenant_isolation: t(
              "platform.intelligence.settings.enforcement.gateLabels.enterprise_maps_to_tenant_isolation",
            ),
          },
        },
      }}
    />
  );
}
