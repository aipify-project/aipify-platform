import PlatformSystemStatusPanel from "@/components/platform/PlatformSystemStatusPanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformSystemPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform", "branding"]);
  const t = createTranslator(dict);

  return (
    <PlatformSystemStatusPanel
      labels={{
        title: t("platform.system.title"),
        subtitle: t("platform.system.subtitle"),
        loading: t("platform.system.loading"),
        empty: t("platform.system.empty"),
        operational: t("platform.system.operational"),
        degraded: t("platform.system.degraded"),
        outage: t("platform.system.outage"),
        pending: t("platform.system.pending"),
        aiSummaryTitle: t("platform.system.aiSummaryTitle"),
        pulseLabel: t("branding.pulseLabel"),
        lastChecked: t("platform.system.lastChecked"),
        summaries: {
          attentionRequired: t("platform.system.summaries.attentionRequired"),
          unknown: t("platform.system.summaries.unknown"),
          allClear: t("platform.system.summaries.allClear"),
        },
        nextActions: {
          confirmStripeFulfillment: t("platform.system.nextActions.confirmStripeFulfillment"),
          reviewPaymentProviders: t("platform.system.nextActions.reviewPaymentProviders"),
          reviewInstallations: t("platform.system.nextActions.reviewInstallations"),
          emailTransportOff: t("platform.system.nextActions.emailTransportOff"),
          retryHealth: t("platform.system.nextActions.retryHealth"),
        },
        services: {
          supabase: t("platform.system.services.supabase"),
          resend: t("platform.system.services.resend"),
          klarna: t("platform.system.services.klarna"),
          stripe: t("platform.system.services.stripe"),
          aipifyApi: t("platform.system.services.aipifyApi"),
          installWebhooks: t("platform.system.services.installWebhooks"),
          stripeWebhooks: t("platform.system.services.stripeWebhooks"),
        },
        details: {
          supabase: t("platform.system.details.supabase"),
          resend: t("platform.system.details.resend"),
          klarna: t("platform.system.details.klarna"),
          stripe: t("platform.system.details.stripe"),
          aipifyApi: t("platform.system.details.aipifyApi"),
          installWebhooks: t("platform.system.details.installWebhooks"),
          stripeWebhooks: t("platform.system.details.stripeWebhooks"),
        },
        stripeWebhookDetails: {
          legacyEndpoint: t("platform.system.stripeWebhookDetails.legacyEndpoint"),
          canonicalPendingFulfillment: t(
            "platform.system.stripeWebhookDetails.canonicalPendingFulfillment",
          ),
          configuredNoSignedEvidence: t(
            "platform.system.stripeWebhookDetails.configuredNoSignedEvidence",
          ),
          fulfillmentVerified: t("platform.system.stripeWebhookDetails.fulfillmentVerified"),
          fulfillmentStale: t("platform.system.stripeWebhookDetails.fulfillmentStale"),
          fulfillmentUnknown: t("platform.system.stripeWebhookDetails.fulfillmentUnknown"),
          emailTransportSeparate: t(
            "platform.system.stripeWebhookDetails.emailTransportSeparate",
          ),
        },
      }}
    />
  );
}
