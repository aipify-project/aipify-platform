import { PlatformSalesPanel } from "@/components/platform/billing/PlatformSalesPanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformBillingSalesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const s = "platform.billingSales";

  // Billing layout already provides PlatformPageFrame + finance sub-nav.
  return (
    <PlatformSalesPanel
      locale={locale}
      labels={{
        title: t(`${s}.title`),
        subtitle: t(`${s}.subtitle`),
        loading: t(`${s}.loading`),
        loadError: t(`${s}.loadError`),
        retry: t(`${s}.retry`),
        empty: t(`${s}.empty`),
        searchPlaceholder: t(`${s}.searchPlaceholder`),
        exportCsv: t(`${s}.exportCsv`),
        paidAt: t(`${s}.paidAt`),
        customer: t(`${s}.customer`),
        product: t(`${s}.product`),
        reference: t(`${s}.reference`),
        amount: t(`${s}.amount`),
        status: t(`${s}.status`),
        provider: t(`${s}.provider`),
        detail: t(`${s}.detail`),
        totalMatching: t(`${s}.totalMatching`),
        lastRefreshed: t(`${s}.lastRefreshed`),
        unavailable: t(`${s}.unavailable`),
        statusPaid: t(`${s}.statusPaid`),
        providerStripe: t(`${s}.providerStripe`),
        openInvoice: t(`${s}.openInvoice`),
        technicalRef: t(`${s}.technicalRef`),
      }}
    />
  );
}
