import { BillingCommerceSubNav } from "@/components/platform/billing";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { FINANCE_CENTER_TABS } from "@/lib/platform/billing-commerce-center/finance-tabs";
import type { FinanceCenterTabId } from "@/lib/platform/billing-commerce-center/finance-tabs";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformBillingLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  const tabLabels = Object.fromEntries(
    FINANCE_CENTER_TABS.map((tab) => [tab.id, t(tab.labelKey)]),
  ) as Record<FinanceCenterTabId, string>;

  const secondaryLabels: Record<string, string> = {};
  for (const tab of FINANCE_CENTER_TABS) {
    for (const item of tab.secondary) {
      secondaryLabels[item.id] = t(item.labelKey);
    }
  }

  return (
    <PlatformPageFrame tight>
      <BillingCommerceSubNav
        ariaLabel={t("platform.billingCommerceCenter.subNavAria")}
        secondaryAriaLabel={t("platform.billingCommerceCenter.secondaryNavAria")}
        tabLabels={tabLabels}
        secondaryLabels={secondaryLabels}
      />
      {children}
    </PlatformPageFrame>
  );
}
