import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSalesCommissionHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSalesCommissionHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";

/**
 * Sales / commission hub for tenant commercial.
 * CSP sellers stay on commissions thin-host (settlement) — no /partners bounce.
 */
export default async function SalesPartnerSalesPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner/sales");
    }
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/commissions");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode === "tenant_seller" || ctx.mode === "csp") {
    redirect("/app/sales-partner/commissions");
  }
  if (ctx.mode === "temporarily_unavailable" || ctx.mode === "activation_pending") {
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/commissions");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode !== "tenant_commercial") {
    return renderSellerPageUnavailable();
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerSalesCommissionHubPanel
        labels={ctx.labels}
        licenseActive={ctx.licenseActive}
        locale={ctx.locale}
      />
    </Suspense>
  );
}
