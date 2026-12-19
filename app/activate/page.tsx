import { PublicCheckoutActivatePanel } from "@/components/marketing/public-checkout/PublicCheckoutActivatePanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export default async function PublicCheckoutActivatePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; purchaseRef?: string; purchase_ref?: string }>;
}) {
  const query = await searchParams;
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["marketing"]);
  const t = createTranslator(dict);
  const prefix = "marketing.publicCheckout.activate";

  return (
    <PublicCheckoutActivatePanel
      token={(query.token ?? "").trim()}
      purchaseRef={(query.purchaseRef ?? query.purchase_ref ?? "").trim()}
      labels={{
        title: t(`${prefix}.title`),
        pending: t(`${prefix}.pending`),
        redeem: t(`${prefix}.redeem`),
        completeProfile: t(`${prefix}.completeProfile`),
        invalid: t("marketing.publicCheckout.errors.activation_token_invalid"),
        expired: t("marketing.publicCheckout.errors.activation_token_expired"),
        closed: t(`${prefix}.closed`),
        continueCta: t(`${prefix}.continueCta`),
      }}
    />
  );
}
