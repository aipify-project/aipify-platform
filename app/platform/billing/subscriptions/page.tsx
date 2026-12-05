import SubscriptionsPanel from "@/components/platform/SubscriptionsPanel";
import {
  paymentProviderLabels,
  paymentStatusLabels,
  planTypeLabels,
  subscriptionStatusLabels,
} from "@/lib/platform/labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformBillingSubscriptionsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform", "branding"]);
  const t = createTranslator(dict);

  return (
    <SubscriptionsPanel
      locale={locale}
      labels={{
        title: t("platform.billingCommerceCenter.modules.subscriptions"),
        subtitle: t("platform.billingCommerceCenter.moduleDescriptions.subscriptions"),
        loading: t("platform.subscriptions.loading"),
        empty: t("platform.subscriptions.empty"),
        customer: t("platform.subscriptions.customer"),
        customerNumber: t("platform.customers.customerNumber"),
        plan: t("platform.subscriptions.plan"),
        planType: t("platform.subscriptions.planType"),
        status: t("platform.subscriptions.status"),
        trial: t("platform.subscriptions.trial"),
        price: t("platform.subscriptions.price"),
        billingCycle: t("platform.subscriptions.billingCycle"),
        daysRemaining: t("platform.subscriptions.daysRemaining"),
        nextBillingDate: t("platform.subscriptions.nextBillingDate"),
        provider: t("platform.subscriptions.provider"),
        paymentStatus: t("platform.subscriptions.paymentStatus"),
        statusLabels: subscriptionStatusLabels(t),
        planTypeLabels: planTypeLabels(t),
        providerLabels: paymentProviderLabels(t),
        paymentStatusLabels: paymentStatusLabels(t),
        pulseLabel: t("branding.pulseLabel"),
        unavailable: t("platform.economyDisplay.unavailable"),
        notRegistered: t("platform.economyDisplay.notRegistered"),
        lifetime: t("platform.economyDisplay.lifetime"),
        monthly: t("platform.economyDisplay.monthly"),
        yearly: t("platform.economyDisplay.yearly"),
        oneTime: t("platform.economyDisplay.oneTime"),
        filterAll: t("platform.subscriptions.filters.all"),
        filterCommercial: t("platform.subscriptions.filters.commercial"),
        filterInternal: t("platform.subscriptions.filters.internal"),
        filterLifetime: t("platform.subscriptions.filters.lifetime"),
        classInternal: t("platform.subscriptions.classes.internal"),
        classLifetime: t("platform.subscriptions.classes.lifetime"),
        classCommercial: t("platform.subscriptions.classes.commercial"),
        honestyNote: t("platform.subscriptions.honestyNote"),
        salesLink: t("platform.subscriptions.salesLink"),
        noNextChargeLifetime: t("platform.subscriptions.noNextChargeLifetime"),
        productEntitlementsTitle: t("platform.subscriptions.productEntitlementsTitle"),
        productEntitlementsSubtitle: t("platform.subscriptions.productEntitlementsSubtitle"),
      }}
    />
  );
}
