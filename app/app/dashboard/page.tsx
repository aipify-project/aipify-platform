import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AppContentWidth, AppErrorState } from "@/components/app/design";
import { WorkspaceDashboardPanel } from "@/components/app/workspace-dashboard/WorkspaceDashboardPanel";
import {
  buildWorkspaceDashboardLabels,
  loadWorkspaceDashboardBundle,
  presentWorkspaceLicenseStatusLabel,
  workspaceLicenseStatusTone,
  type WorkspaceDashboardBundle,
} from "@/lib/app-workspace-dashboard";
import { loadAppMenuCapabilityBundle } from "@/lib/core/app-menu-capability/load-bundle";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import { getRequestAuthenticatedUser } from "@/lib/tenant/request-auth-user";
import { buildWebsiteKompisConnectionAttention } from "@/lib/app/foundation-home-attention";
import { loadWebsiteKompisConnectionSummary } from "@/lib/website-kompis-connection/load-summary";
import { loadWebsiteKompisEntitlementForAppTenant } from "@/lib/marketing/website-kompis-licensed-availability-server";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import {
  personalSellerJourneyActive,
  resolvePersonalSellerJourney,
} from "@/lib/app/personal-seller-journey";
import { customerFacingPlanLabel } from "@/lib/app/foundation-product-card";

function emptyForbiddenBundle(): WorkspaceDashboardBundle {
  return {
    organizationName: null,
    planLabel: null,
    licenseStatusLabel: null,
    licenseStatusTone: "slate",
    generatedAt: new Date().toISOString(),
    modules: [],
    activeModuleCount: 0,
    setupModuleCount: 0,
    tickets: {
      availability: "forbidden",
      countsPartial: false,
      counts: {
        open: null,
        waitingAipify: null,
        waitingCustomer: null,
        resolved: null,
      },
      recent: [],
      lastUpdatedAt: null,
      listHref: "/app/support/requests",
      createHref: null,
      createEnabled: false,
      messageKey: "forbidden",
    },
    partner: {
      availability: "not_authorized",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      },
      partnerHref: null,
      lastUpdatedAt: null,
      messageKey: "not_authorized",
    },
    attention: [],
    pendingSellerApplication: false,
    approvedSellerTraining: false,
    personalSellerContext: false,
  };
}

/** Shared workspace control center — modules, tickets, and authorized partner KPIs. */
export default async function AppWorkspaceDashboardPage() {
  const locale = await getLocale();
  const [customerDict, licenseDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure", "core"]),
    getDictionary(locale, ["license", "shell"]),
  ]);
  const dict = { ...customerDict, ...licenseDict };
  const t = createTranslator(dict);
  const labels = buildWorkspaceDashboardLabels(t);

  let bundle: WorkspaceDashboardBundle | null = null;
  let criticalFailure = false;

  try {
    const supabase = await createClient();
    const user = await getRequestAuthenticatedUser();
    if (!user) {
      bundle = emptyForbiddenBundle();
    } else {
      const [{ context, errorMessage }, capabilityBundle] = await Promise.all([
        getRequestAppOrganizationContext(),
        loadAppMenuCapabilityBundle(supabase),
      ]);

      if (errorMessage && context.state === "database_execution_error") {
        criticalFailure = true;
      } else {
        let organizationName: string | null = null;
        let planLabel: string | null = null;
        let licenseStatusLabel: string | null = null;
        let licenseStatusTone: WorkspaceDashboardBundle["licenseStatusTone"] = "slate";
        let webNeedsSetup = false;
        const sellerProfile = (await tryLoadPublicSellerCanonicalProfile(user.id)).profile;
        const sellerJourney = resolvePersonalSellerJourney(sellerProfile);
        const sellerWorkspaceName = sellerProfile?.companyName?.trim() || null;
        const sellerOnlyWithoutPaidPlan =
          personalSellerJourneyActive(sellerJourney.stage) &&
          (context.state !== "ready" || context.has_app_access !== true);

        if (context.state === "ready") {
          organizationName =
            context.workspace_name ?? context.licensed_to ?? sellerWorkspaceName ?? null;
          planLabel = sellerOnlyWithoutPaidPlan
            ? null
            : customerFacingPlanLabel(context.plan_name ?? null);
          licenseStatusLabel = presentWorkspaceLicenseStatusLabel(context.license_status, t);
          licenseStatusTone = workspaceLicenseStatusTone(context.license_status);
          try {
            const webAvailable = await loadWebsiteKompisEntitlementForAppTenant(
              supabase,
              context.customer_id
            );
            if (webAvailable === true) {
              const connection = await loadWebsiteKompisConnectionSummary(supabase);
              if (!connection.accessDenied) {
                const attention = buildWebsiteKompisConnectionAttention(
                  webAvailable,
                  connection.summary.aggregate,
                  {
                    domainCount: connection.summary.activeDomainCount,
                    pendingDomainCount: connection.summary.pendingDomainCount,
                  },
                );
                webNeedsSetup = attention.length > 0;
              }
            }
          } catch {
            // Setup signal stays false when connection cannot be read.
          }
        } else if (sellerOnlyWithoutPaidPlan) {
          organizationName = sellerWorkspaceName;
          planLabel = null;
        }

        bundle = await loadWorkspaceDashboardBundle({
          supabase,
          userId: user.id,
          capabilityBundle,
          organizationName,
          planLabel,
          licenseStatusLabel,
          licenseStatusTone,
          webNeedsSetup,
          tenantId:
            context.state === "ready"
              ? context.customer_id ?? context.organization_id
              : capabilityBundle.organizationId,
        });
        if (bundle.pendingSellerApplication) {
          bundle = {
            ...bundle,
            licenseStatusLabel: t("customerApp.portalStructure.sellerApplication.homeStatus"),
            licenseStatusTone: "amber",
          };
        } else if (bundle.personalSellerContext && sellerOnlyWithoutPaidPlan) {
          bundle = {
            ...bundle,
            planLabel: null,
            licenseStatusLabel:
              sellerJourney.stage === "certified"
                ? t("customerApp.portalStructure.sellerApplication.statuses.certified")
                : t("customerApp.portalStructure.accountProfile.approvedCertificationRequired"),
            licenseStatusTone: sellerJourney.stage === "certified" ? "emerald" : "amber",
          };
        }
      }
    }
  } catch {
    criticalFailure = true;
  }

  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  if (criticalFailure || !bundle) {
    return (
      <AppContentWidth className="relative">
        <div className="mb-4 flex justify-end">
          <HomeKompisHelpButton
            label={askKompis}
            query={`${askKompis}: ${labels.title}`}
          />
        </div>
        <AppErrorState
          title={labels.loadErrorTitle}
          description={labels.loadErrorDescription}
          retryLabel={labels.retryLabel}
          returnHref="/app/dashboard"
          returnLabel={labels.retryLabel}
        />
      </AppContentWidth>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <WorkspaceDashboardPanel labels={labels} bundle={bundle} locale={locale} />
    </div>
  );
}
