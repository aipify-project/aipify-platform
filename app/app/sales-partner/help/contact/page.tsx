import Link from "next/link";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";
import { getMerchantSupportIntakeGateState } from "@/lib/support-intake/merchant-intake";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Merchant Sales Partner contact — canonical APP surface.
 * Distinct from Growth Partners `/partners/account/help/contact`.
 * Merchant → Aipify Support stays fail-closed until the sealed RPC is live.
 * Seller↔company messaging uses `/app/sales-partner/messages`.
 */
export default async function SalesPartnerMerchantHelpContactPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/contact");
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  const gate = getMerchantSupportIntakeGateState();
  const ns = "customerApp.salesPartnerCommercial.helpContact";

  return (
    <div>
      <section className="mx-auto max-w-3xl space-y-6 py-2">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold text-slate-900">{t(`${ns}.title`)}</h1>
          <p className="text-sm text-slate-600">{t(`${ns}.intro`)}</p>
        </header>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            {t(`${ns}.blockedTitle`)}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{t(`${ns}.blockedBody`)}</p>
          <dl className="mt-4 grid gap-2 text-sm text-slate-600">
            <div>
              <dt className="font-medium text-slate-800">{t(`${ns}.statusLabel`)}</dt>
              <dd>{gate.live ? t(`${ns}.statusLive`) : t(`${ns}.statusPrepared`)}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-800">{t(`${ns}.programLabel`)}</dt>
              <dd>{gate.programKind}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-800">
                {t(`${ns}.emailTransportLabel`)}
              </dt>
              <dd>{t(`${ns}.emailTransportOff`)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-slate-500">{t(`${ns}.growthPartnerNote`)}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/app/sales-partner/messages"
              className="inline-flex items-center rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
            >
              {t(`${ns}.messagesCta`)}
            </Link>
            <Link
              href="/app/support/requests"
              className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800"
            >
              {t(`${ns}.appSupportCta`)}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
