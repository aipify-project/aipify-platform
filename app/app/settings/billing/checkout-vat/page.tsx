import { CheckoutVatExperience } from "@/components/shared/checkout-vat";
import { buildCheckoutVatLabels } from "@/lib/checkout-vat-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type Props = {
  searchParams: Promise<{ product?: string; subtotal?: string; currency?: string }>;
};

/** Phase 585 platform subscription VAT checkout — moved from /app/checkout (Phase 612 Service POS). */
export default async function CheckoutVatPage({ searchParams }: Props) {
  const params = await searchParams;
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "checkoutVat");
  const labels = buildCheckoutVatLabels(createTranslator(dict));

  return wrapAssistantPageWithKompis(labels.title, (
    <CheckoutVatExperience
      backHref="/app/settings/billing/packages"
      labels={labels}
      initialProductType={params.product ?? "subscription"}
      initialSubtotal={Number(params.subtotal ?? 0)}
      initialCurrency={params.currency ?? "NOK"}
    />
  ));
}
