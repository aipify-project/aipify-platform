import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSettingsHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { resolveAuthorizedMerchantDisplayName } from "@/lib/sales-partner-commercial-product/authorized-merchant-display-name";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";

/**
 * Resolve authorized company display name from Sales Partner branding Core,
 * then the signed-in tenant workspace. Never invent a platform identity.
 */
async function resolveAuthorizedCompanyName(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_sales_partner_program_branding", {
      p_program_key: "tenant_commercial",
    });
    const payload =
      !error && data && typeof data === "object"
        ? (data as {
            ok?: boolean;
            branding?: { company_name?: string | null } | null;
          })
        : null;
    const brandingName =
      payload && payload.ok !== false
        ? String(payload.branding?.company_name ?? "").trim() || null
        : null;
    const access = await requireReadyAppPortalContext(supabase);
    return resolveAuthorizedMerchantDisplayName({
      brandingName,
      workspaceName: access.ok ? access.context.workspace_name : null,
      licensedTo: access.ok ? access.context.licensed_to : null,
    });
  } catch {
    return null;
  }
}

export default async function SalesPartnerSettingsPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner/settings");
    }
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/help");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/products");
  }
  if (ctx.mode === "csp") {
    // Sellers do not get the merchant settings hub.
    redirect("/app/sales-partner/help");
  }
  if (ctx.mode === "temporarily_unavailable" || ctx.mode === "activation_pending") {
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/help");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode !== "tenant_commercial") {
    return renderSellerPageUnavailable();
  }

  const locale = await getLocale();
  const organizationName = await resolveAuthorizedCompanyName();
  const t = createTranslator(await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]));
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${ctx.labels.settingsTitle}`}
        />
      </div>
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <SalesPartnerSettingsHubPanel
          labels={ctx.labels}
          locale={locale}
          organizationName={organizationName}
        />
      </Suspense>
    </div>
  );
}
