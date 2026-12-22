import Link from "next/link";
import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { CopyLinkButton } from "@/components/personal-sales-page/CopyLinkButton";
import { ShareLinkButton } from "@/components/personal-sales-page/ShareLinkButton";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import {
  createCspListClient,
  loadCspPartnerLeads,
  resolveCspPartnerScope,
} from "@/lib/certified-sales-partner/partner-scoped-read";
import { firstEligibleCspSalesProductKey } from "@/lib/certified-sales-partner/copy-link-eligibility";
import { evaluateSalesLinkGates } from "@/lib/certified-sales-partner/partner-overview";
import { uniqueCspProductKeys } from "@/lib/certified-sales-partner/partner-leads-customers";
import { sellerRegisterProductDisplayName } from "@/lib/marketing-materials/product-names";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { buildCspPublicLinkPath, isCspLinkCode } from "@/lib/certified-sales-partner/attribution-policy";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  getOwnUnifiedSellerSalesLinks,
  resolvePersonalSalesPath,
  toPublicPersonalSalesUrl,
} from "@/lib/growth-partner-bridge";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { resolvePersonalSellerJourney } from "@/lib/app/personal-seller-journey";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/**
 * Merchant owners manage published products and sales destinations.
 * Company sellers stay on the company products panel.
 * Aipify seller personal sales pages stay on the seller surface.
 */
export default async function AppSalesPartnerSalesPageAlias() {
  const access = await resolveCommercialPanelAccess();
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sales?tab=products");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
  const t = createTranslator(dict);
  const ns = "customerApp.salesPartnerCommercial.approvedSeller";
  const sellerNs = "customerApp.portalStructure.sellerApplication";
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  const profile = user ? (await tryLoadPublicSellerCanonicalProfile(user.id)).profile : null;
  const journey = resolvePersonalSellerJourney(profile);
  const overview = await callCspRpc(supabase, "csp_get_partner_overview");
  const view = overview.ready ? parseCspPortalView(overview.data) : null;
  const raw =
    overview.ready && overview.data && typeof overview.data === "object"
      ? (overview.data as Record<string, unknown>)
      : {};
  const salesMeasured = raw.sales_summary != null;
  const eligibleProductKey = view ? firstEligibleCspSalesProductKey(view.overview) : null;
  const productRef = eligibleProductKey ?? "";
  const gate = view && productRef ? evaluateSalesLinkGates(view.overview, productRef) : null;
  const attributionLink = view?.links.find((item) => item.active && isCspLinkCode(item.code)) ?? null;
  const salesPath =
    journey.salesRightsOpen && attributionLink?.code && gate?.allowed && productRef
      ? buildCspPublicLinkPath({
          code: attributionLink.code,
          productKey: productRef,
          channel: "referral_link",
        })
      : null;

  const unified = await getOwnUnifiedSellerSalesLinks(supabase);
  const personalSlugIssued = Boolean(
    unified.ready && unified.data.ok && unified.data.primaryLinkSlug,
  );
  const personalLinkActive =
    unified.ready &&
    unified.data.ok &&
    (unified.data.linkStatus ?? "").trim().toLowerCase() === "active";
  const personalRelative =
    unified.ready && unified.data.ok
      ? resolvePersonalSalesPath({
          growthPartnerSlug: unified.data.primaryLinkSlug,
          linkStatus: unified.data.linkStatus,
          locale,
        })
      : null;
  const personalPublicUrl = toPublicPersonalSalesUrl(personalRelative);
  const personalPublished = Boolean(personalPublicUrl);
  const approved = journey.stage === "approved_training" || journey.stage === "certified";
  const publicAccessOpen = Boolean(
    personalPublished && personalPublicUrl && personalRelative && journey.salesRightsOpen,
  );
  const previewSellerName = view?.overview.displayName || journey.fullName;
  const previewProductNames = uniqueCspProductKeys(view?.overview.products ?? [])
    .map((key) => sellerRegisterProductDisplayName(key, locale))
    .filter((name): name is string => Boolean(name));
  const lockedNext = journey.salesRightsOpen
    ? eligibleProductKey
      ? t(`${ns}.landingPreviewNextPublish`)
      : t(`${ns}.landingPreviewNextProductCert`)
    : approved
      ? t(`${ns}.landingPreviewNextApproved`)
      : t(`${ns}.landingPreviewNextPending`);
  const lockedBody = journey.salesRightsOpen
    ? t(`${ns}.landingLockedBodyCertified`)
    : t(`${ns}.landingLockedBody`);
  const gateMessage = !approved
    ? t(`${ns}.landingGatePending`)
    : journey.salesRightsOpen
      ? t(`${ns}.landingGateProductCert`)
      : t(`${ns}.landingGateApproved`);
  let potentialCustomers: number | null = null;
  if (user) {
    const scope = await resolveCspPartnerScope(user.id);
    if (scope.ok) {
      try {
        potentialCustomers = (await loadCspPartnerLeads(createCspListClient(), scope.partnerId)).length;
      } catch {
        potentialCustomers = null;
      }
    }
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8 py-6`}>
      <section className={AppLayoutClasses.card} aria-labelledby="my-sales-page">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="my-sales-page" className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
              {t(`${ns}.landingTitle`)}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
              {t(`${ns}.landingIntro`)}
            </p>
          </div>
          <HomeKompisHelpButton
            label={t("customerApp.portalStructure.knowledge.askCompanion")}
            query={`${t("customerApp.portalStructure.knowledge.askCompanion")}: ${t(`${ns}.landingTitle`)}`}
          />
        </div>
        {!overview.ready || !view ? (
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{t(`${ns}.landingUnavailable`)}</p>
        ) : null}
        {view && !gate?.allowed ? (
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">
            {gateMessage}
          </p>
        ) : null}
        {view && gate?.allowed && !attributionLink ? (
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{t(`${ns}.landingNoLink`)}</p>
        ) : null}

        {publicAccessOpen && personalPublicUrl && personalRelative ? (
          <div className="mt-5 space-y-2 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{t(`${ns}.landingPersonal`)}</h2>
              <AipifyStatusBadge kind="completed" label={t(`${ns}.landingPublicationOpen`)} />
            </div>
            {previewSellerName ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {t(`${ns}.landingPreviewSeller`)}: {previewSellerName}
              </p>
            ) : null}
            {previewProductNames.length > 0 ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {t(`${ns}.landingPreviewProducts`)}: {previewProductNames.join(", ")}
              </p>
            ) : view ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{t(`${ns}.landingPreviewNoProducts`)}</p>
            ) : null}
            <p className="break-all text-sm">{personalPublicUrl}</p>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton value={personalPublicUrl} copyLabel={t(`${ns}.landingCopy`)} copiedLabel={t(`${ns}.landingCopied`)} />
              <ShareLinkButton value={personalPublicUrl} shareLabel={t(`${ns}.landingShare`)} copiedLabel={t(`${ns}.landingCopied`)} />
              <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-[#5538D3]" href={personalRelative}>
                {t(`${ns}.landingOpen`)}
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-2 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{t(`${ns}.landingLockedTitle`)}</h2>
              <AipifyStatusBadge kind="waiting" label={t(`${ns}.landingPublicationClosed`)} />
            </div>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{lockedBody}</p>
            {previewSellerName ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {t(`${ns}.landingPreviewSeller`)}: {previewSellerName}
              </p>
            ) : null}
            {previewProductNames.length > 0 ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {t(`${ns}.landingPreviewProducts`)}: {previewProductNames.join(", ")}
              </p>
            ) : view ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{t(`${ns}.landingPreviewNoProducts`)}</p>
            ) : null}
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{lockedNext}</p>
            {view &&
            journey.salesRightsOpen &&
            !personalPublished &&
            unified.ready &&
            unified.data.ok &&
            personalSlugIssued &&
            !personalLinkActive ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {t(`${ns}.landingPersonalLinkInactive`)}
              </p>
            ) : null}
            {view &&
            journey.salesRightsOpen &&
            !personalPublished &&
            unified.ready &&
            unified.data.ok &&
            !personalSlugIssued ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{t(`${ns}.landingNoLink`)}</p>
            ) : null}
          </div>
        )}

        {salesPath ? (
          <div className="mt-4 space-y-2 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
            <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{t(`${ns}.landingSalesLink`)}</h2>
            <p className="break-all text-sm">{`${salesPath}&lang=${locale}`}</p>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton
                value={`${salesPath}&lang=${locale}`}
                copyLabel={t(`${ns}.landingCopy`)}
                copiedLabel={t(`${ns}.landingCopied`)}
              />
              <ShareLinkButton
                value={`${salesPath}&lang=${locale}`}
                shareLabel={t(`${ns}.landingShare`)}
                copiedLabel={t(`${ns}.landingCopied`)}
              />
              <Link
                className="inline-flex min-h-11 items-center text-sm font-semibold text-[#5538D3]"
                href={`${salesPath}&lang=${locale}`}
              >
                {t(`${ns}.landingOpen`)}
              </Link>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-3">
          {(approved && !journey.salesRightsOpen) || (journey.salesRightsOpen && !eligibleProductKey) ? (
            <Link
              href="/app/sales-partner/academy"
              className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {t(`${sellerNs}.academyCta`)}
            </Link>
          ) : null}
          <Link
            href="/app/sales-partner/leads"
            className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
          >
            {t(`${ns}.landingLeads`)}
          </Link>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-sm font-semibold">{t(`${ns}.landingVisits`)}</dt>
            <dd>{t(`${ns}.landingNotMeasured`)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">{t(`${ns}.overviewPotentialCustomers`)}</dt>
            <dd>
              {potentialCustomers == null
                ? t(`${ns}.landingCountUnavailable`)
                : String(potentialCustomers)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">{t(`${ns}.overviewRegisteredSales`)}</dt>
            <dd>{salesMeasured && view ? String(view.salesTotal) : t(`${ns}.landingNotMeasured`)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
