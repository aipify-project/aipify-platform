import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { TenantCommercialMessagesPanel } from "@/components/app/tenant-seller-messages/TenantCommercialMessagesPanel";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { getTenantSellerMessagesPanelLabels } from "@/lib/tenant-seller-messages/panel-labels";
import { resolveTenantSellerMessagesContext } from "@/lib/tenant-seller-messages/resolve-context";

async function messagesKompisHeader(title: string) {
  const locale = await getLocale();
  const t = createTranslator(
    await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]),
  );
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  return (
    <div className="flex justify-end px-6 pt-6">
      <HomeKompisHelpButton
        label={askKompis}
        query={`${askKompis}: ${title}`}
      />
    </div>
  );
}

/**
 * Feature owner: CUSTOMER APP (thin host)
 * TCM plane only for tenant_commercial. CSP reuses Partners messages surface.
 * Agent 3 owns TCM contract; Agent 2 provides commercial loader programId + layout tokens.
 * SalesPartnerCommercialMessagesPanel remains available for chrome experiments — this host
 * uses the complete TCM panel so inbox/sent/archive/trash/reply are functional.
 */
export default async function SalesPartnerMessagesPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  const { hasApprovedPersonalSellerHost, renderSellerPageUnavailable } = await import(
    "@/lib/app/approved-seller-native-host"
  );
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner/messages");
    }
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  } else if (
    ctx.mode === "temporarily_unavailable" ||
    ctx.mode === "activation_pending"
  ) {
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }
  if (ctx.mode === "tenant_seller") {
    const locale = await getLocale();
    const panelLabels = await getTenantSellerMessagesPanelLabels(locale);
    const supabase = await createClient();
    const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase });
    const programId =
      companies.map((company) => company.programId?.trim() || "").find((id) => id.length > 0) ??
      null;
    return (
      <div className="space-y-4">
        {await messagesKompisHeader(panelLabels.title)}
        <div className={AppLayoutClasses.sectionGap}>
          <TenantCommercialMessagesPanel
            labels={panelLabels}
            programId={programId}
            contextReason={programId ? "ok" : "no_program"}
            viewerRole="seller"
          />
        </div>
      </div>
    );
  }
  if (
    ctx.mode === "csp" ||
    ctx.mode === "unauthorized" ||
    ctx.mode === "temporarily_unavailable" ||
    ctx.mode === "activation_pending"
  ) {
    const { PartnersMessagesCenterPanel } = await import(
      "@/components/partners-portal/PartnersMessagesCenterPanel"
    );
    const { renderAppSellerSection } = await import("@/lib/app/render-app-seller-section");
    const { buildPartnersPortalMessagesLabels } = await import("@/lib/partners-portal/shell-labels");
    const locale = await getLocale();
    const appDict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
    const tGrowth = createTranslator(appDict);
    const messagesHelp = tGrowth(
      "customerApp.salesPartnerCommercial.approvedSeller.messagesKompisHelp",
    );
    return renderAppSellerSection({
      titleKey: "messagesTitle",
      subtitleKey: "messagesIntro",
      kompisQuery: messagesHelp,
      helpText: messagesHelp,
      children: ({ locale, t, tApp }) => {
        const labels = buildPartnersPortalMessagesLabels(t);
        labels.notReadyBody = tApp(
          "customerApp.salesPartnerCommercial.approvedSeller.messagesNotReadyBody",
        );
        labels.unavailable = tApp(
          "customerApp.salesPartnerCommercial.approvedSeller.materialsUnavailable",
        );
        labels.askKompis = tApp("customerApp.portalStructure.knowledge.askCompanion");
        return (
          <PartnersMessagesCenterPanel
            locale={locale}
            labels={labels}
            hideHeader
          />
        );
      },
    });
  }
  if (ctx.mode !== "tenant_commercial") {
    return renderSellerPageUnavailable();
  }

  const locale = await getLocale();
  const panelLabels = await getTenantSellerMessagesPanelLabels(locale);
  const supabase = await createClient();
  const messaging = await resolveTenantSellerMessagesContext(supabase, ctx.organizationId);

  let contextReason: "ok" | "license_pending" | "no_program" | "unavailable" = "unavailable";
  let programId: string | null = typeof ctx.programId === "string" ? ctx.programId : null;

  if (messaging.ok) {
    contextReason = "ok";
    programId = programId ?? messaging.programId;
  } else if (!ctx.licenseActive || messaging.reason === "license_inactive") {
    contextReason = "license_pending";
  } else if (
    messaging.reason === "program_missing" ||
    messaging.reason === "license_unavailable" ||
    messaging.reason === "tenant_required"
  ) {
    contextReason = programId ? "ok" : "no_program";
  } else if (programId && ctx.licenseActive) {
    contextReason = "ok";
  }

  return (
    <div className="space-y-4">
      {await messagesKompisHeader(panelLabels.title)}
      <div className={AppLayoutClasses.sectionGap}>
        <TenantCommercialMessagesPanel
          labels={panelLabels}
          programId={programId}
          contextReason={contextReason}
          viewerRole="admin"
        />
      </div>
    </div>
  );
}
