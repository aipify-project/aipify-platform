import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSellersAdminPanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";

export default async function SalesPartnerSellersAdminPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner/sellers");
    }
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/customers");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/products");
  }
  if (ctx.mode === "csp") {
    redirect("/app/sales-partner/customers");
  }
  if (ctx.mode === "temporarily_unavailable" || ctx.mode === "activation_pending") {
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/customers");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode !== "tenant_commercial") {
    return renderSellerPageUnavailable();
  }

  const locale = await getLocale();
  const t = createTranslator(await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]));
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${ctx.labels.sellersTitle}`}
        />
      </div>
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <SalesPartnerSellersAdminPanel
          labels={ctx.labels}
          licenseActive={ctx.licenseActive}
          licenseLevelKey={ctx.licenseLevelKey}
          maxActiveSellers={ctx.maxActiveSellers}
          activeSellerCount={ctx.activeSellerCount}
          pendingInvitationCount={ctx.pendingInvitationCount}
          programId={ctx.programId}
        />
      </Suspense>
    </div>
  );
}
