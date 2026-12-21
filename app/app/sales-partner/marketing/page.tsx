import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerMarketingHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerMarketingHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";

export default async function SalesPartnerMarketingPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner/marketing");
    }
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/materials");
    }
    return renderSellerPageUnavailable();
  }
  if (ctx.mode === "tenant_seller" || ctx.mode === "csp") {
    redirect("/app/sales-partner/materials");
  }
  if (ctx.mode === "temporarily_unavailable" || ctx.mode === "activation_pending") {
    if (await hasApprovedPersonalSellerHost()) {
      redirect("/app/sales-partner/materials");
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
      <SalesPartnerMarketingHubPanel labels={ctx.labels} licenseActive={ctx.licenseActive} />
    </Suspense>
  );
}
