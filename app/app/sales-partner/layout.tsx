import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { SellerAppDeniedNotice } from "@/components/app/sales-partner-commercial/SellerAppDeniedNotice";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SalesPartnerCommercialShell } from "@/components/app/sales-partner-commercial/SalesPartnerCommercialShell";
import { SalesPartnerSurfaceSwitch } from "@/components/app/sales-partner-commercial/SalesPartnerSurfaceSwitch";
import { hasDualSalesPrograms } from "@/lib/app-portal/program-context/select";
import { CspSalesPartnerAppShell } from "@/lib/sales-partner-app-migration/csp-app-shell";
import { MerchantSellerWorkspaceNavLoader } from "@/components/app/sales-partner-commercial/MerchantSellerWorkspaceNavLoader";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getLocale } from "@/lib/i18n/get-locale";
import { isSalesPartnerInviteAcceptSurface } from "@/lib/tenant/resolve-app-layout-branch";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { isSellerAcademyLearnerPath } from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import {
  preparePublicSellerSalesJourney,
  tryLoadPublicSellerCanonicalProfile,
  type PublicSellerCanonicalProfile,
} from "@/lib/platform/public-seller-canonical-csp";
import { SellerApplicationStatusPanel } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { buildSellerApplicationLabels } from "@/lib/sales-partner-commercial-product/seller-application-labels";
import {
  publicSellerBlockedStatus,
  sellerApplicationPanelView,
} from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import {
  isPendingSellerLearningPath,
  pendingSellerSupportContentPath,
  publicSellerAwaitingProgramDecision,
  sellerApplicationDisplayStatusLabel,
  sellerApplicationVisibleStatusKey,
} from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { shouldPreserveMerchantSalesPartnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import {
  resolveSalesPartnerAccessPrefer,
  SALES_PARTNER_SURFACE_COOKIE,
} from "@/lib/sales-partner-commercial-product/sales-partner-surface";
import type { CommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

async function SalesPartnerSurfaceSwitchSlot({
  access,
  prefer,
}: {
  access: CommercialPanelAccess;
  prefer: "auto" | "sales_partner_commercial";
}) {
  if (access.kind !== "allowed" || !hasDualSalesPrograms(access.programContext.programs)) {
    return null;
  }
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
  const t = createTranslator(dict);
  return (
    <SalesPartnerSurfaceSwitch
      current={prefer === "sales_partner_commercial" ? "commercial" : "seller"}
      title={t("customerApp.portalStructure.sellerApplication.surfaceSwitchTitle")}
      sellerLabel={t("customerApp.portalStructure.sellerApplication.surfaceSwitchSeller")}
      commercialLabel={t("customerApp.portalStructure.sellerApplication.surfaceSwitchCommercial")}
    />
  );
}

async function SellerApplicationStatusLayout({
  profile,
  access,
  prefer,
}: {
  profile: PublicSellerCanonicalProfile;
  access: CommercialPanelAccess;
  prefer: "auto" | "sales_partner_commercial";
}) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
  const t = createTranslator(dict);
  const statusKey = sellerApplicationVisibleStatusKey(profile.partnerStatus);
  const statusLabel = sellerApplicationDisplayStatusLabel(statusKey, t);
  return (
    <CspSalesPartnerAppShell source="growth">
      <SalesPartnerSurfaceSwitchSlot access={access} prefer={prefer} />
      <SellerApplicationStatusPanel
        labels={buildSellerApplicationLabels(t)}
        statusLabel={statusLabel}
        locale={locale}
        {...sellerApplicationPanelView(profile)}
      />
    </CspSalesPartnerAppShell>
  );
}

async function PendingSellerSupportLayout({
  access,
  prefer,
  children,
}: {
  access: CommercialPanelAccess;
  prefer: "auto" | "sales_partner_commercial";
  children: ReactNode;
}) {
  return (
    <CspPortalSessionProvider>
      <CspSalesPartnerAppShell source="growth">
        <SalesPartnerSurfaceSwitchSlot access={access} prefer={prefer} />
        {children}
      </CspSalesPartnerAppShell>
    </CspPortalSessionProvider>
  );
}

function pendingSellerMayOpenSupportContent(
  pathname: string,
  profile: PublicSellerCanonicalProfile,
): boolean {
  return (
    !publicSellerBlockedStatus(profile) &&
    publicSellerAwaitingProgramDecision(profile) &&
    pendingSellerSupportContentPath(pathname)
  );
}

/**
 * Sales Partner panel gate: CSP/growth partner OR operational tenant_commercial license.
 * Aipify certified sellers (CSP) never require a purchased Sales Partner business subscription.
 * Transient entitlement failures must not present as "license required".
 * Paid tenant_commercial owners get commercial shell; CSP/growth get seller nav shell with APP-mapped hrefs.
 */
export default async function SalesPartnerAppLayout({ children }: { children: ReactNode }) {
  const headerStore = await headers();
  const cookieStore = await cookies();
  const pathname = headerStore.get("x-pathname") ?? "/app/sales-partner";
  const search = headerStore.get("x-search") ?? "";
  const surfaceCookie = cookieStore.get(SALES_PARTNER_SURFACE_COOKIE)?.value ?? null;
  const prefer = resolveSalesPartnerAccessPrefer({
    pathname,
    search,
    cookie: surfaceCookie,
  });
  const loginNext = `${pathname}${search}`;

  // Invite accept is auth-only. Invitees may not yet belong to an organisation
  // or hold a CSP / merchant license. Core still fail-closes the token.
  if (isSalesPartnerInviteAcceptSurface(pathname)) {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect(`/login?next=${encodeURIComponent(loginNext)}`);
    }
    return (
      <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}>
        {children}
      </div>
    );
  }

  const access = await resolveCommercialPanelAccess({
    prefer,
    includeMembershipSummary: false,
  });

  if (access.kind === "unauthorized") {
    redirect(`/login?next=${encodeURIComponent(loginNext)}`);
  }

  const membershipClient = await createClient();
  const membershipUser = await getAuthenticatedUserFromSession(membershipClient);
  const membershipLearnerPromise = membershipUser
    ? resolveAcademyLearnerAccess({
        supabase: membershipClient,
        authUserId: membershipUser.id,
      })
    : Promise.resolve({ membershipOnly: false });
  const profileReadPromise = membershipUser
    ? (async () => {
        try {
          await preparePublicSellerSalesJourney({
            supabase: membershipClient,
            authUserId: membershipUser.id,
          });
        } catch {
          // Core identity read failure is handled by the profile read below.
        }
        return tryLoadPublicSellerCanonicalProfile(membershipUser.id);
      })()
    : Promise.resolve({ ok: true as const, profile: null });
  const [membershipLearner, initialProfileRead] = await Promise.all([
    membershipLearnerPromise,
    profileReadPromise,
  ]);
  const keepMerchantSurface =
    shouldPreserveMerchantSalesPartnerSurface(access, {
      pathname,
      search,
      cookie: surfaceCookie,
    }) || membershipLearner.membershipOnly;

  {
    const user = membershipUser;
    if (user) {
      const profileRead = initialProfileRead;
      // A failed canonical profile read stays fail-closed. Pending sellers must not
      // keep operational routes when the profile cannot be verified.
      if (!profileRead.ok && !keepMerchantSurface) {
        const locale = await getLocale();
        const labels = await getSalesPartnerCommercialLabels(locale);
        return (
          <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
            <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
              <h1 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.entitlementTemporarilyUnavailableTitle}
              </h1>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.entitlementTemporarilyUnavailableBody}
              </p>
              <a
                href="/app/sales-partner"
                className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
              >
                {labels.entitlementTemporarilyUnavailableRetry}
              </a>
            </div>
          </div>
        );
      }
      const profile = profileRead.profile;
      if (
        profile &&
        !keepMerchantSurface &&
        (publicSellerBlockedStatus(profile) || publicSellerAwaitingProgramDecision(profile))
      ) {
        if (
          pendingSellerMayOpenSupportContent(pathname, profile) ||
          (!publicSellerBlockedStatus(profile) &&
            publicSellerAwaitingProgramDecision(profile) &&
            isPendingSellerLearningPath(pathname))
        ) {
          return (
            <PendingSellerSupportLayout access={access} prefer={prefer}>
              {children}
            </PendingSellerSupportLayout>
          );
        }
        return <SellerApplicationStatusLayout profile={profile} access={access} prefer={prefer} />;
      }
    }
  }

  if (access.kind === "unavailable" || access.kind === "denied") {
    if (access.kind === "denied") {
      const supabase = await createClient();
      const user = await getAuthenticatedUserFromSession(supabase);
      if (user) {
        const learner = await resolveAcademyLearnerAccess({ supabase, authUserId: user.id });
        if (learner.allowed && learner.membershipOnly) {
          redirect("/app/academy");
        }
        if (learner.allowed) {
          if (!isSellerAcademyLearnerPath(pathname) && pathname !== "/app/sales-partner") {
            redirect("/app/sales-partner/academy");
          }
          return (
            <CspPortalSessionProvider>
              <CspSalesPartnerAppShell source="growth">{children}</CspSalesPartnerAppShell>
            </CspPortalSessionProvider>
          );
        }
        const profileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
        const profile = profileRead.profile;
        if (profile && publicSellerAwaitingProgramDecision(profile) && !publicSellerBlockedStatus(profile)) {
          if (
            pendingSellerMayOpenSupportContent(pathname, profile) ||
            isPendingSellerLearningPath(pathname)
          ) {
            return (
              <PendingSellerSupportLayout access={access} prefer={prefer}>
                {children}
              </PendingSellerSupportLayout>
            );
          }
          return <SellerApplicationStatusLayout profile={profile} access={access} prefer={prefer} />;
        }
        if (profile && !publicSellerBlockedStatus(profile) && !publicSellerAwaitingProgramDecision(profile)) {
          return (
            <CspPortalSessionProvider>
              <CspSalesPartnerAppShell source="growth">{children}</CspSalesPartnerAppShell>
            </CspPortalSessionProvider>
          );
        }
      }
    }

    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);

    if (access.kind === "unavailable") {
      const supabase = await createClient();
      const user = await getAuthenticatedUserFromSession(supabase);
      if (user) {
        const profileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
        const profile = profileRead.profile;
        if (profile && (publicSellerBlockedStatus(profile) || publicSellerAwaitingProgramDecision(profile))) {
          if (
            pendingSellerMayOpenSupportContent(pathname, profile) ||
            (!publicSellerBlockedStatus(profile) &&
              publicSellerAwaitingProgramDecision(profile) &&
              isPendingSellerLearningPath(pathname))
          ) {
            return (
              <PendingSellerSupportLayout access={access} prefer={prefer}>
                {children}
              </PendingSellerSupportLayout>
            );
          }
          return <SellerApplicationStatusLayout profile={profile} access={access} prefer={prefer} />;
        }
        if (profile) {
          return (
            <CspPortalSessionProvider>
              <CspSalesPartnerAppShell source="growth">{children}</CspSalesPartnerAppShell>
            </CspPortalSessionProvider>
          );
        }
      }
      return (
        <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
          <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
            <h1 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.entitlementTemporarilyUnavailableTitle}
            </h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.entitlementTemporarilyUnavailableBody}
            </p>
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.entitlementTemporarilyUnavailableHint}
            </p>
            <a
              href="/app/sales-partner"
              className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {labels.entitlementTemporarilyUnavailableRetry}
            </a>
          </div>
        </div>
      );
    }

    if (access.entitlementState === "EXPIRED") {
      return <SellerAppDeniedNotice status="subscription_required" />;
    }
    if (access.entitlementState === "ACTIVATION_PENDING") {
      return (
        <div className={`${AppLayoutClasses.pageWidth} px-4 sm:px-6 lg:px-8 py-10`}>
          <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
            <h1 className="text-xl font-semibold">{labels.entitlementActivationPendingTitle}</h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.entitlementActivationPendingBody}
            </p>
          </div>
        </div>
      );
    }
    const commercialDenied = access.entitlementState === "UNLICENSED";
    return (
      <SellerAppDeniedNotice
        status={commercialDenied ? "commercial_license_required" : "csp_partner_required"}
      />
    );
  }

  if (access.source === "tenant_commercial") {
    return (
      <div
        className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}
      >
        <SalesPartnerSurfaceSwitchSlot access={access} prefer={prefer} />
        <SalesPartnerCommercialShell>{children}</SalesPartnerCommercialShell>
      </div>
    );
  }

  if (access.source === "tenant_seller" || membershipLearner.membershipOnly) {
    return (
      <CspSalesPartnerAppShell source="csp">
        <MerchantSellerWorkspaceNavLoader />
        {children}
      </CspSalesPartnerAppShell>
    );
  }

  // CSP / Growth: partner_identity access — full seller nav in APP (no paid SKU).
  return (
    <CspPortalSessionProvider>
      <CspSalesPartnerAppShell source={access.source === "growth" ? "growth" : "csp"}>
        <SalesPartnerSurfaceSwitchSlot access={access} prefer={prefer} />
        {children}
      </CspSalesPartnerAppShell>
    </CspPortalSessionProvider>
  );
}
