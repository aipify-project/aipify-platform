import { Suspense } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  SalesPartnerInviteAcceptPanel,
  type InviteAcceptLabels,
} from "@/components/app/sales-partner-commercial/SalesPartnerInviteAcceptPanel";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SalesPartnerInviteAcceptPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, [
    "growthPartners",
    "portalStructure",
  ]);
  const t = createTranslator(dict);
  const ns = "customerApp.salesPartnerCommercial.inviteAccept";
  const labels: InviteAcceptLabels = {
    title: t(`${ns}.title`),
    successBody: t(`${ns}.successBody`),
    waitlistBody: t(`${ns}.waitlistBody`),
    duplicateBody: t(`${ns}.duplicateBody`),
    continueCta: t(`${ns}.continueCta`),
    blockedBody: t(`${ns}.blockedBody`),
    errorExpired: t(`${ns}.errorExpired`),
    errorRevoked: t(`${ns}.errorRevoked`),
    errorCapacity: t(`${ns}.errorCapacity`),
    errorInvalid: t(`${ns}.errorInvalid`),
    errorEmailMismatch: t(`${ns}.errorEmailMismatch`),
    errorGeneric: t(`${ns}.errorGeneric`),
  };
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <SalesPartnerInviteAcceptPanel labels={labels} />
      </Suspense>
    </div>
  );
}
