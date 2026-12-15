import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSettingsHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

/**
 * Resolve authorized company display name from Sales Partner branding Core.
 * Never invent "Your company" — empty means unresolved / operator must set.
 */
async function resolveAuthorizedCompanyName(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_sales_partner_program_branding", {
      p_program_key: "tenant_commercial",
    });
    if (error || !data || typeof data !== "object") return null;
    const payload = data as {
      ok?: boolean;
      branding?: { company_name?: string | null } | null;
    };
    if (payload.ok === false) return null;
    const name = String(payload.branding?.company_name ?? "").trim();
    return name || null;
  } catch {
    return null;
  }
}

export default async function SalesPartnerSettingsPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/settings");
  }
  if (ctx.mode === "csp") {
    // Aipify CSP sellers: help / getting-started (no paid SP settings hub).
    redirect("/app/sales-partner/help");
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  const locale = await getLocale();
  const organizationName = await resolveAuthorizedCompanyName();

  return (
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
  );
}
