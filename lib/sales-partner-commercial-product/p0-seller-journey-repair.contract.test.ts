import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GROWTH_PARTNER_APP_ROUTE } from "@/lib/growth-partner-signup/constants";
import { isSellerAppSurface } from "@/lib/tenant/resolve-app-layout-branch";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

assert.equal(GROWTH_PARTNER_APP_ROUTE, "/app/sales-partner");
assert.equal(isSellerAppSurface("/app/notifications"), true);
assert.equal(isSellerAppSurface("/app/account/notifications"), true);
assert.equal(isSellerAppSurface("/app/support/requests"), true);
const notificationGate = read("components/app/notifications/useNotificationOrganizationGate.ts");
assert.match(notificationGate, /growth-partner-application-status/);
assert.match(notificationGate, /isNotificationInboxReady/);
const preferencesRoute = read("app/api/presence/preferences/route.ts");
assert.match(preferencesRoute, /tryLoadPublicSellerCanonicalProfile/);
assert.match(preferencesRoute, /if \(!sellerProfile\) return access.response/);
const settingsPanel = read("components/app/account/NotificationSettingsPanel.tsx");
assert.match(settingsPanel, /useOptionalUnifiedNotificationFeed/);
assert.doesNotMatch(settingsPanel, /useUnifiedNotificationFeed\(/);

const overview = read("app/app/sales-partner/page.tsx");
assert.doesNotMatch(overview, /PartnersHome/);
assert.doesNotMatch(overview, /@\/app\/partners\/page/);
assert.match(overview, /SellerApplicationStatusPanel/);
assert.match(overview, /ApprovedSellerOverviewPanel/);
assert.match(overview, /SalesPartnerGrowWithAipifyPanel/);
assert.match(overview, /sellerApplicationVisibleStatusKey/);
assert.match(overview, /sellerApplicationDisplayStatusLabel/);

const pendingTemplate = read("app/app/sales-partner/template.tsx");
assert.match(pendingTemplate, /pendingSellerOperationalRouteLocked/);
assert.match(pendingTemplate, /sellerApplicationDisplayStatusLabel/);
assert.match(pendingTemplate, /SellerApplicationStatusPanel/);
assert.match(pendingTemplate, /shouldPreserveMerchantSalesPartnerSurface/);
assert.match(pendingTemplate, /resolveSalesPartnerAccessPrefer/);

const linksPage = read("app/app/sales-partner/links/page.tsx");
assert.match(linksPage, /CertifiedSalesPartnerLinkPanel/);
assert.match(linksPage, /renderAppSellerSection/);
assert.doesNotMatch(linksPage, /@\/app\/partners\/referrals\/links\/page/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /hideHeader/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /buildAppSellerEmptyModel/);
assert.doesNotMatch(read("app/app/sales-partner/leads/page.tsx"), /buildSectionHero/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /customersQualificationNote/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /customersAttributionDurationNote/);
assert.match(read("app/api/certified-sales-partner/customers/route.ts"), /attributed_customers/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"), /attributionDurationNote/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /hideHeader/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /buildAppSellerEmptyModel/);
assert.doesNotMatch(read("app/app/sales-partner/customers/page.tsx"), /buildSectionHero/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /hideHeader/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /buildAppSellerEmptyModel/);
assert.doesNotMatch(read("app/app/sales-partner/pipeline/page.tsx"), /buildSectionHero/);
assert.doesNotMatch(read("app/app/sales-partner/links/page.tsx"), /buildSectionHero/);
assert.doesNotMatch(read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx"), /window\.confirm/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx"), /confirmDeactivateCode/);
assert.match(read("app/app/sales-partner/links/page.tsx"), /linksGuideTitle/);
assert.match(read("app/app/sales-partner/links/page.tsx"), /campaignsTabOverview/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx"), /tabOverview/);
assert.doesNotMatch(read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx"), /<select/);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /helpGettingStartedIntro/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionRenewalsBody/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionMonthlyBody/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /leadsSellerCode/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /leadsSearchLabel/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /listProductFilter/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /listProductFilter/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /listDateFrom/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /listCurrencyFilter/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /listDateFrom/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /salesSearchLabel/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx"), /productFilterLabel/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"), /productFilterLabel/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"), /filterCspSaleRows/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"), /AipifyLoader/);
assert.match(read("components/partners-portal/CspPortalSessionProvider.tsx"), /CspPortalUnavailableFallback/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx"), /CspPortalUnavailableFallback/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"), /CspPortalUnavailableFallback/);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerWorkspacePanel.tsx"),
  /state === "ready"/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerWorkspacePanel.tsx"),
  /pendingSellerSupportContentPath\(pathname\)/,
);
assert.match(read("lib/sales-partner-commercial-product/load-approved-seller-overview.ts"), /countCspPartnerUniqueCustomers/);
assert.match(read("lib/sales-partner-commercial-product/load-approved-seller-overview.ts"), /paidCommissionFromEconomyPayload/);
assert.doesNotMatch(read("lib/sales-partner-commercial-product/load-approved-seller-overview.ts"), /paidCommission = partner\.kpis\.payableCommission/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.match(read("app/app/sales-partner/products/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.match(read("app/app/sales-partner/links/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"), /labels.unavailable/);
assert.doesNotMatch(read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"), /row.lineCount \?\? "—"/);
assert.match(read("lib/certified-sales-partner/attribution-policy.ts"), /sales_partner_commercial/);
assert.match(read("lib/certified-sales-partner/product-catalog-display.ts"), /sales_partner_commercial/);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /hideHeader/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionMonthlyBody/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionYearlyBody/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionRenewalsBody/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionIntervalGap/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionUnavailableNote/);
assert.doesNotMatch(read("app/app/sales-partner/commissions/page.tsx"), /commission.notes/);
assert.doesNotMatch(read("app/app/sales-partner/commissions/page.tsx"), /@\/app\/partners\/settlement\/page/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingTitle/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingVisits/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingNotMeasured/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingLockedTitle/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /publicAccessOpen/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /AipifyStatusBadge/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingPreviewSeller/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /journey.salesRightsOpen && attributionLink/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /firstEligibleCspSalesProductKey/);
assert.doesNotMatch(read("app/app/sales-partner/sales-page/page.tsx"), /products\[0\]/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingGateProductCert/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingPreviewNextProductCert/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingPersonalLinkInactive/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /primaryLinkSlug/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /linkStatus/);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /personalSlugIssued/);
assert.match(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /personalSlugIssued &&\s*!personalLinkActive/,
);
assert.match(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /!personalSlugIssued[\s\S]{0,120}landingNoLink/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /attributionLink\s*\?\s*t\(`\$\{ns\}\.landingPersonalLinkInactive`\)/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /!attributionLink[\s\S]{0,160}landingNoLink/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /gate\?\.allowed && !attributionLink/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /ensure_own_growth_partner_app_profile_from_csp|ensureOwnGrowthPartnerAppProfileFromCsp/,
);
assert.match(read("app/app/sales-partner/sales-page/page.tsx"), /landingCountUnavailable/);
assert.doesNotMatch(
  read("app/app/sales-partner/sales-page/page.tsx"),
  /potentialCustomers == null[\s\S]{0,80}landingUnavailable/,
);
assert.match(
  read("components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx"),
  /multiplePrograms/,
);
assert.match(
  read("components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx"),
  /labels\.sellerProductsNoIntervalVariant/,
);
assert.doesNotMatch(
  read("components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx"),
  /aria-label=\{labels\.sellerProductsNoIntervalVariant\}[\s\S]{0,80}—/,
);
assert.match(
  read("lib/app-portal/customer-catalog/presentation.ts"),
  /labels\.purchaseClosed/,
);
assert.match(read("app/app/sales-partner/help/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /helpSalesLinksBody/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /helpSharedProfileBody/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /helpAcademyBody/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /hidePendingSellerHelpOperationalCtas/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /loadAppPendingSellerHelpLocked/);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /pendingHelpLocked/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /pendingHelpLocked/);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerGettingStartedPanel.tsx"),
  /pendingHelpLocked/,
);
assert.match(read("app/app/sales-partner/help/page.tsx"), /helpContactBody/);
assert.match(read("app/app/sales-partner/help/page.tsx"), /helpSharedTitle/);
assert.doesNotMatch(read("app/app/sales-partner/help/page.tsx"), /Platform Admin/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionRefundsTitle/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionPayoutBody/);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /messagesNotReadyBody/);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /materialsUnavailable/);
assert.doesNotMatch(
  read("components/partners-portal/PartnersMessagesCenterPanel.tsx"),
  /emptyFallback: "—"/,
);
assert.match(
  read("components/partners-portal/PartnersMessagesCenterPanel.tsx"),
  /emptyFallback: labels\.unavailable/,
);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /askCompanion/);
assert.match(read("lib/app/render-app-seller-section.tsx"), /workspaceNotReadyBody/);
assert.match(read("lib/app/render-app-seller-section.tsx"), /workspaceSuspendedTitle/);
assert.match(read("lib/app/render-app-seller-section.tsx"), /workspaceApplyCta/);
assert.match(read("lib/app/render-app-seller-section.tsx"), /workspacePendingReviewTitle/);
assert.match(
  read("locales/no/customer-app/growthPartners.json"),
  /"workspacePendingReviewTitle": "Søknaden din er under behandling"/,
);
assert.doesNotMatch(
  read("locales/no/customer-app/growthPartners.json"),
  /"workspacePendingReviewTitle": "Selgersøknaden din er til vurdering"/,
);
assert.doesNotMatch(read("lib/app/render-app-seller-section.tsx"), /Partner area/);
assert.match(read("app/app/sales-partner/leads/page.tsx"), /leadsPrivacyNote/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /customersConfirmedCol/);
assert.match(read("app/app/sales-partner/customers/page.tsx"), /customersPeriodsCol/);
assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /salesPeriodsCol/);
assert.match(read("app/app/sales-partner/links/page.tsx"), /linksFailClosed/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsPayoutTitle/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsSettlementsIntro/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionHeroTitle/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionTimelineTitle/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionRegistrationBody/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionToSettlement/);
assert.match(read("lib/sales-partner-app-migration/render-marketing-host.tsx"), /toolsAssetsEmptyBody/);
assert.match(read("app/app/sales-partner/email-templates/page.tsx"), /templatesLocaleNote/);
assert.match(read("app/app/sales-partner/materials/page.tsx"), /materialsUnavailable/);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /gettingStartedLinkBody/);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /gettingStartedIdentityTitle/);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /gettingStartedFollowBody/);
assert.doesNotMatch(read("app/app/sales-partner/help/getting-started/page.tsx"), /partnersPortal/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /helpContactIntro/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /helpContactIntroClosed/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /gate\.live/);
assert.doesNotMatch(read("locales/en/customer-app/growthPartners.json"), /When ticket intake is active/);
assert.doesNotMatch(read("locales/no/customer-app/growthPartners.json"), /Når saksinntak er aktivt/);
assert.doesNotMatch(read("locales/en/partnersPortal.json"), /When case intake is active/);
assert.doesNotMatch(read("locales/no/partnersPortal.json"), /Når mottak av henvendelser er aktivt/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionMonthlyTitle/);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /commissionPayoutTopicTitle/);
assert.match(
  read("components/partners-portal/CspPortalSessionProvider.tsx"),
  /session\.state === "ready" && !session\.portal/,
);
assert.match(read("app/app/sales-partner/materials/page.tsx"), /materialsProductUnknown/);
assert.match(read("lib/marketing-materials/product-names.ts"), /cspProductDisplayName/);
assert.match(read("lib/marketing-materials/product-names.ts"), /matchCustomerActiveLocale/);
assert.match(
  read("components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter.tsx"),
  /labels\.unknownProduct/,
);
assert.doesNotMatch(read("lib/marketing-materials/product-names.ts"), /return productKey/);
assert.doesNotMatch(
  read("lib/marketing-materials/product-names.ts"),
  /UNKNOWN_PRODUCT_LABEL\[locale\]/,
);
assert.doesNotMatch(read("app/app/sales-partner/customers/page.tsx"), /First payment confirmed/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /helpContactAccountCategory/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /helpContactCommissionCategory/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /helpContactSenderTitle/);
assert.match(read("app/app/sales-partner/links/page.tsx"), /leadsSellerCode/);
assert.match(read("lib/sales-partner-app-migration/render-marketing-host.tsx"), /toolsCertRequired/);
assert.match(read("lib/sales-partner-app-migration/render-marketing-host.tsx"), /toolsFollowPotentialCustomers/);
assert.match(read("app/app/sales-partner/email-templates/page.tsx"), /templatesCertRequired/);
assert.match(read("app/app/sales-partner/email-templates/page.tsx"), /cspProductDisplayName/);
assert.doesNotMatch(read("app/app/sales-partner/email-templates/page.tsx"), /filterKompisWeb/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionTimelinePaidBody/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsStatementRecipientPending/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsSettlementsTitle/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsSettlementsEmptyBody/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /commissionsStatementCoreActivation/);
assert.doesNotMatch(read("locales/en/partnerSettlements.json"), /Requires Core activation/);
assert.doesNotMatch(read("locales/en/customer-app/growthPartners.json"), /"commissionsSettlementsTitle": "Monthly settlements"/);
assert.doesNotMatch(read("locales/en/partnersPortal.json"), /"title": "Monthly settlements"/);
assert.doesNotMatch(read("locales/en/platform.json"), /monthly settlement/);
assert.doesNotMatch(read("locales/no/platform.json"), /månedlig oppgjør|månedlige oppgjør/);
assert.match(read("locales/en/platform.json"), /"title": "Aipify seller register"/);
assert.match(read("locales/en/platform.json"), /"kpiApprovedPartners": "Approved sellers"/);
assert.match(read("locales/no/platform.json"), /"title": "Aipifys selgerregister"/);
assert.match(
  read("locales/en/platform.json"),
  /"productLabels": \{\s*"kompis_web": "Kompis Web",\s*"kompis_bedrift": "Kompis Bedrift",\s*"sales_partner": "Sales Partner",\s*"unknown": "Product"/,
);
assert.match(read("lib/partners-portal/csp-workspace-labels.ts"), /"kompis_bedrift", "sales_partner"/);
assert.doesNotMatch(read("locales/en/platform.json"), /monthly settlement/i);
assert.doesNotMatch(read("locales/no/platform.json"), /månedlig[e]? oppgjør/i);
assert.doesNotMatch(read("locales/en/partnersPortal.json"), /"title": "Monthly settlements"/);
assert.doesNotMatch(read("locales/no/partnersPortal.json"), /"title": "Månedlige oppgjør"/);
assert.match(read("locales/no/platform.json"), /"publishMeaning": "Selger-publisering styrer bare selgersynlighet/);
assert.match(read("locales/sv/platform.json"), /"publishMeaning": "Säljarpublicering styr bara säljarsynlighet/);
assert.doesNotMatch(read("locales/en/partnerSettlements.json"), /until Core assigns/);
assert.doesNotMatch(read("locales/no/partnerSettlements.json"), /før Core tildeler/);
assert.match(read("locales/no/partnersPortal.json"), /"leads": "Potensielle kunder"/);
assert.match(read("locales/sv/partnersPortal.json"), /"leads": "Potentiella kunder"/);
assert.match(read("locales/da/partnersPortal.json"), /"leads": "Potentielle kunder"/);
assert.match(read("locales/es/partnersPortal.json"), /"leads": "Clientes potenciales"/);
assert.match(read("locales/pl/partnersPortal.json"), /"leads": "Potencjalni klienci"/);
assert.match(read("locales/uk/partnersPortal.json"), /"leads": "Потенційні клієнти"/);
assert.doesNotMatch(read("locales/no/partnersPortal.json"), /"leads": "Leads"/);
assert.doesNotMatch(read("locales/sv/partnersPortal.json"), /"leads": "Leads"/);
assert.doesNotMatch(read("locales/da/partnersPortal.json"), /"leads": "Leads"/);
assert.doesNotMatch(read("locales/es/partnersPortal.json"), /"leads": "Leads"/);
assert.doesNotMatch(read("locales/pl/partnersPortal.json"), /"leads": "Leads"/);
assert.doesNotMatch(read("locales/uk/partnersPortal.json"), /"leads": "Leads"/);
assert.match(read("locales/no/partnersPortal.json"), /"emptyTitle": "Ingen potensielle kunder ennå"/);
assert.match(read("locales/no/partnersPortal.json"), /"dateEmpty": "Ikke rapportert"/);
for (const locale of ["en", "no", "sv", "da", "es", "pl", "uk"] as const) {
  assert.doesNotMatch(read(`locales/${locale}/partnersPortal.json`), /"dateEmpty": "—"/);
}
assert.match(read("locales/no/partnersPortal.json"), /"loading": "Laster"/);
assert.match(read("locales/no/customer-app/growthPartners.json"), /"customers": "Potensielle kunder og kunder for selgerprogrammet/);
assert.doesNotMatch(read("locales/no/customer-app/growthPartners.json"), /"customers": "Leads og kunder/);
assert.doesNotMatch(read("locales/sv/customer-app/growthPartners.json"), /"customers": "Leads och kunder/);
assert.doesNotMatch(read("locales/da/customer-app/growthPartners.json"), /"customers": "Leads og kunder/);
assert.doesNotMatch(read("locales/es/customer-app/growthPartners.json"), /"customers": "Leads y clientes/);
assert.doesNotMatch(read("locales/pl/customer-app/growthPartners.json"), /"customers": "Leady i klienci/);
assert.doesNotMatch(read("locales/uk/customer-app/growthPartners.json"), /"customers": "Ліди та клієнти/);


assert.doesNotMatch(read("locales/sv/platform.json"), /Seller publish controls partner visibility only/);
assert.doesNotMatch(read("app/app/sales-partner/help/page.tsx"), /@\/app\/partners\//);
assert.match(read("app/app/sales-partner/help/getting-started/page.tsx"), /renderAppSellerSection/);
assert.doesNotMatch(read("app/app/sales-partner/help/getting-started/page.tsx"), /@\/app\/partners\//);
assert.match(read("app/app/sales-partner/help/commission/page.tsx"), /renderAppSellerSection/);
assert.doesNotMatch(read("app/app/sales-partner/help/commission/page.tsx"), /@\/app\/partners\//);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/help/contact/page.tsx"), /CertifiedSalesPartnerContactPanel/);
assert.doesNotMatch(read("app/app/sales-partner/help/contact/page.tsx"), /Merchant Support intake/);
assert.doesNotMatch(read("app/app/sales-partner/help/contact/page.tsx"), /@\/app\/partners\//);
assert.match(read("app/app/sales-partner/email-templates/page.tsx"), /renderAppSellerSection/);
assert.doesNotMatch(read("app/app/sales-partner/email-templates/page.tsx"), /@\/app\/partners\//);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/messages/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.doesNotMatch(read("app/app/sales-partner/messages/page.tsx"), /@\/app\/partners\//);
assert.doesNotMatch(read("app/app/sales-partner/page.tsx"), /return null/);
assert.doesNotMatch(read("app/app/sales-partner/sales/page.tsx"), /return null/);
assert.doesNotMatch(read("app/app/sales-partner/marketing/page.tsx"), /return null/);
assert.doesNotMatch(read("app/app/sales-partner/sellers/page.tsx"), /return null/);
assert.match(read("app/app/sales-partner/sales/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.match(read("app/app/sales-partner/settings/page.tsx"), /hasApprovedPersonalSellerHost/);
assert.match(read("app/app/sales-partner/sellers/page.tsx"), /\/app\/sales-partner\/customers/);
assert.doesNotMatch(read("app/app/sales-partner/sellers/page.tsx"), /@\/app\/partners\//);

const competingApply = read("app/(kompis-sales)/certified-sales-partner/page.tsx");
assert.match(competingApply, /growth-partners/);
assert.doesNotMatch(competingApply, /CertifiedSalesPartnerRegistrationForm/);
assert.match(read("components/partners-portal/CertifiedSalesPartnerWorkspacePanel.tsx"), /\/growth-partners#apply/);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerWorkspacePanel.tsx"),
  /\/certified-sales-partner#apply/,
);

const salesLayout = read("app/app/sales-partner/layout.tsx");
assert.match(salesLayout, /CspSalesPartnerAppShell/);
assert.match(salesLayout, /pathname !== "\/app\/sales-partner"/);
assert.match(salesLayout, /tryLoadPublicSellerCanonicalProfile/);
assert.match(salesLayout, /Promise.all/);
assert.match(salesLayout, /Pending sellers must not/);
assert.doesNotMatch(salesLayout, /&& access\.kind !== "allowed"/);
assert.match(salesLayout, /publicSellerAwaitingProgramDecision/);
assert.match(salesLayout, /pendingSellerSupportContentPath/);
assert.match(salesLayout, /PendingSellerSupportLayout/);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerWorkspacePanel.tsx"),
  /pendingSellerSupportContentPath/,
);
assert.match(salesLayout, /sellerApplicationVisibleStatusKey/);
assert.match(salesLayout, /sellerApplicationDisplayStatusLabel/);
assert.match(salesLayout, /shouldPreserveMerchantSalesPartnerSurface/);
assert.match(salesLayout, /SalesPartnerSurfaceSwitch/);
assert.doesNotMatch(salesLayout, /authorizedSources.includes\("tenant_commercial"\)/);
assert.match(read("lib/sales-partner-commercial-product/load-commercial-page.ts"), /resolveSalesPartnerAccessPrefer/);
assert.doesNotMatch(
  read("lib/sales-partner-commercial-product/load-commercial-page.ts"),
  /prefer: "sales_partner_commercial"/,
);
assert.match(salesLayout, /access.kind === "unavailable"/);
assert.match(overview, /temporarily_unavailable/);

const appLayout = read("app/app/layout.tsx");
assert.match(appLayout, /publicSellerExistingApplicationAccess/);
assert.match(appLayout, /tryLoadPublicSellerCanonicalProfile/);
assert.doesNotMatch(read("lib/sales-partner-commercial-product/index.ts"), /export \* from "\.\/license-nav-access"/);
assert.match(read("lib/sales-partner-commercial-product/license-nav-access.ts"), /server-only/);
assert.match(read("lib/platform/public-seller-canonical-csp.ts"), /tryLoadPublicSellerCanonicalProfile/);
assert.match(appLayout, /existingSellerApplicationVisible/);
assert.match(appLayout, /existingSellerApplicationVisible \|\|/);
assert.match(appLayout, /sellerJourneyRequired/);
assert.match(appLayout, /applySellerNav/);
assert.match(appLayout, /sellerWorkspaceUnready/);
assert.doesNotMatch(appLayout, /bg-\[#F7F6F3\]/);
assert.doesNotMatch(appLayout, /bg-aipify-canvas/);
assert.match(appLayout, /salesPartnerGuestSurface \?/);
assert.match(appLayout, /UnifiedNotificationFeedProvider/);

const salesLayoutDenied = read("app/app/sales-partner/layout.tsx");
assert.match(salesLayoutDenied, /publicSellerBlockedStatus\(profile\)/);
assert.match(salesLayoutDenied, /SellerApplicationStatusPanel/);
assert.match(
  read("lib/platform/public-seller-application-review.ts"),
  /countDedupedSellerApplicationsToReview/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /countDedupedSellerApplicationsToReview/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /openSettlementsCount === null \? "—" : nf\.format\(overview\.openSettlementsCount\)/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /unreadMessagesCount == null \? "—" : nf\.format\(unreadMessagesCount\)/,
);
assert.match(
  read("locales/en/partnersPortal.json"),
  /"periodCol": "Period"/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /emptyFallback: string/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /formatDate\(row\.registeredAt, locale, false, labels\.unavailable\)/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /timeZone: sellerListDisplayTimeZone\(\)/,
);
assert.match(
  read("lib/certified-sales-partner/partner-leads-customers.ts"),
  /resolvedOptions\(\)\.timeZone/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /timeZone: "Europe\/Oslo"/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"),
  /attributedAt \?\? row\.registeredAt/,
);
assert.doesNotMatch(
  read("lib/certified-sales-partner/partner-leads-customers.ts"),
  /registeredAt \?\? row\.attributedAt/,
);
assert.doesNotMatch(
  read("lib/certified-sales-partner/portal-view.ts"),
  /matchesCspDateRange\(row\.attributedAt/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx"),
  /formatDate\(row\.registeredAt, locale, false, labels\.unavailable\)/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx"),
  /registeredAt \?\? row\.attributedAt/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"),
  /attributedAt \?\? row\.registeredAt/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"),
  /formatDate\(row\.attributedAt, locale, false, labels\.unavailable\)/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx"),
  /text-\[color:var\(--aipify-text-secondary\)\]">—/,
);
assert.doesNotMatch(
  read("components/partners-portal/CertifiedSalesPartnerNotificationsPanel.tsx"),
  /emptyFallback: "—"/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerNotificationsPanel.tsx"),
  /emptyFallback: labels\.unavailable/,
);
assert.doesNotMatch(read("locales/en/platform.json"), /"dateEmpty": "—"/);
assert.doesNotMatch(read("locales/no/platform.json"), /"dateEmpty": "—"/);
assert.match(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /s\.lineCount === null \? l\.notReported : nf\.format\(s\.lineCount\)/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellersMessageDesk.tsx"),
  /item\.count === null \? "—" : item\.count/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersMessageDesk.tsx"),
  /item\.count === null \? l\.notReported : item\.count/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /<p>\{l\.notReported\}<\/p>\s*\{line\.productKey \?/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /sellerRegisterProductDisplayName\(\s*line\.productKey/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  /labels\.saleStatusLabels\[line\.status\] \?\? labels\.saleStatusLabels\.unknown/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellersOpsPanel.tsx"),
  /str\(r\.productKey\) \|\| l\.notReported/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersOpsPanel.tsx"),
  /sellerRegisterProductDisplayName\(\s*str\(r\.productKey\)/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellersOpsPanel.tsx"),
  /l\.saleStatusLabels\[str\(r\.status\)\] \?\? l\.saleStatusLabels\.unknown/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellerProfile.tsx"),
  /labels\.productLabels\[sale\.productKey\]/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellerProfile.tsx"),
  /sellerRegisterProductDisplayName\(\s*sale\.productKey/,
);
assert.doesNotMatch(
  read("components/platform/sellers/CertifiedSellerProfile.tsx"),
  /labels\.productLabels\[row\.productKey\]/,
);
assert.match(
  read("components/platform/sellers/CertifiedSellerProfile.tsx"),
  /sellerRegisterProductDisplayName\(\s*row\.productKey/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx"),
  /sellerRegisterProductDisplayName\(\s*row\.productKey,\s*locale,\s*labels\.unknownProduct/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx"),
  /sellerRegisterProductDisplayName\(\s*row\.productKey,\s*locale,\s*labels\.unknownProduct/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /sellerRegisterProductDisplayName\(\s*row\.productKey,\s*locale,\s*labels\.unknownProduct/,
);
assert.doesNotMatch(
  read("lib/sales-partner-commercial-product/seller-sales-products.ts"),
  /productKey\.replace\(\/_\/g, " "\)/,
);
assert.match(salesLayoutDenied, /SellerAppDeniedNotice/);
assert.doesNotMatch(salesLayoutDenied, /AipifySystemNotice/);
const sellerDeniedNotice = read("components/app/sales-partner-commercial/SellerAppDeniedNotice.tsx");
assert.match(sellerDeniedNotice, /bg-white/);
assert.match(sellerDeniedNotice, /fullPage=\{false\}/);
assert.doesNotMatch(sellerDeniedNotice, /bg-aipify-canvas/);
assert.match(read("app/app/sales-partner/academy/page.tsx"), /SellerAppDeniedNotice/);
assert.match(read("app/app/sales-partner/certificates/page.tsx"), /SellerAppDeniedNotice/);
assert.match(read("app/app/sales-partner/certificates/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/certificates/page.tsx"), /hideHeader/);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /cspProductDisplayName\(key, locale\) \?\? academyProductDisplayName/,
);
assert.match(
  read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx"),
  /names\[row\.key\] \?\?/,
);
assert.match(read("app/app/sales-partner/materials/page.tsx"), /renderAppSellerSection/);
assert.match(read("app/app/sales-partner/tools/page.tsx"), /SellerSalesGuide/);
assert.match(read("app/app/sales-partner/tools/page.tsx"), /redirectMerchantSellerFromAipifyHost/);
assert.doesNotMatch(read("app/app/sales-partner/tools/page.tsx"), /renderSalesPartnerMarketingHost/);
assert.match(read("lib/sales-partner-app-migration/render-marketing-host.tsx"), /renderAppSellerSection/);

const profilePage = read("app/app/profile/page.tsx");
assert.match(profilePage, /preparePublicSellerSalesJourney/);
assert.match(read("app/api/certified-sales-partner/bank-profile/route.ts"), /preparePublicSellerSalesJourney/);
const canonicalCsp = read("lib/platform/public-seller-canonical-csp.ts");
assert.match(canonicalCsp, /legalBusinessName/);
assert.match(canonicalCsp, /businessRegistrationNumber/);
assert.match(canonicalCsp, /profile\.companyName/);
assert.match(canonicalCsp, /profile\.registrationNumber/);
assert.match(canonicalCsp, /csp_register_partner_application/);
assert.match(read("lib/certified-sales-partner/registration-outcome.ts"), /\/growth-partners#apply/);
assert.doesNotMatch(read("lib/certified-sales-partner/registration-outcome.ts"), /\/certified-sales-partner#apply/);
assert.match(read("lib/sales-partner-commercial-product/pending-seller-route-access.ts"), /\/app\/sales-partner\/messages/);
assert.match(read("app/api/certified-sales-partner/links/route.ts"), /sales_link_gates_not_met/);
assert.match(read("lib/certified-sales-partner/partner-overview.ts"), /CSP_LINK_ELIGIBLE_PARTNER_STATUSES/);
assert.match(read("lib/growth-partner-attribution/product-certification.ts"), /publicSellerSalesRightsGranted/);
assert.doesNotMatch(read("components/app/account-profile/AccountPayoutSection.tsx"), /labels.payoutBody/);

const invoiceDetails = read("app/app/settings/billing/invoice-details/page.tsx");
assert.match(invoiceDetails, /SELLER_PAYOUT_ROUTE/);
assert.match(invoiceDetails, /tryLoadPublicSellerCanonicalProfile/);
assert.match(invoiceDetails, /publicSellerRegistryCancelled/);

const welcome = read("components/app/sales-partner-commercial/SellerApplicationStatusPanel.tsx");
assert.match(welcome, /sellerApplicantFirstName/);
assert.match(welcome, /applicationReference/);
assert.match(welcome, /SellerWelcomeKompisButton/);
assert.match(welcome, /query=\{`\$\{labels\.askKompis\}:/);
const welcomeButton = read("components/app/sales-partner-commercial/SellerWelcomeKompisButton.tsx");
assert.match(welcomeButton, /dispatchOpenKompis\(query \?\? label\)/);
assert.match(welcome, /submittedRegistration/);
assert.match(welcome, /cancelledTitle/);
assert.match(welcome, /registryCancelled/);
assert.doesNotMatch(welcome, /#F7F6F3/);

const partnersLayout = read("app/partners/layout.tsx");
assert.match(partnersLayout, /portal=partner&next=/);
assert.match(partnersLayout, /mapPartnersHrefToAppHost/);
assert.doesNotMatch(partnersLayout, /next=\/partners"/);
assert.match(partnersLayout, /SellerAppDeniedNotice/);
assert.doesNotMatch(partnersLayout, /AipifySystemNotice/);
assert.match(read("lib/growth-partner-signup/canonical-seller-destination.ts"), /mapPartnersHrefToAppHost/);
assert.match(read("app/app/sales-partner/commissions/page.tsx"), /CertifiedSalesPartnerSettlementsPanel/);
assert.doesNotMatch(read("app/app/sales-partner/commissions/page.tsx"), /@\/app\/partners\/settlement\/page/);

const bank = read("components/partners-portal/CertifiedSalesPartnerBankPanel.tsx");
assert.doesNotMatch(bank, /#F7F6F3/);
assert.match(bank, /partner_not_found/);
assert.match(bank, /partnerMissing/);
assert.match(bank, /labels.partnerMissing/);
const training = read("components/partners-portal/CertifiedSalesPartnerTrainingClient.tsx");
assert.doesNotMatch(training, /bg-\[#F7F6F3\]/);

const profile = read("components/app/account-profile/AppCustomerProfilePanel.tsx");
assert.match(profile, /customerBillingLinksVisible/);
assert.match(profile, /activeTab === "payout"/);
assert.match(profile, /tab !== "payout" \|\| view.sellerPayoutAvailable/);

const growthLayout = read("app/app/growth-partner/layout.tsx");
assert.match(growthLayout, /mapGrowthPartnerPathToSellerPanel/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`)) as {
    portalStructure: {
      sellerApplication: Record<string, string>;
      accountProfile: Record<string, string>;
    };
  };
  assert.ok(portal.portalStructure.sellerApplication.productsCta);
  assert.ok(portal.portalStructure.sellerApplication.nextProducts);
  assert.ok(portal.portalStructure.sellerApplication.greeting);
  assert.ok(portal.portalStructure.sellerApplication.nextCertWaitingApproval);
  assert.ok(portal.portalStructure.sellerApplication.submittedRegistration);
  assert.ok(portal.portalStructure.sellerApplication.askKompis);
  assert.ok(portal.portalStructure.sellerApplication.academyBodyPending);
  assert.ok(portal.portalStructure.sellerApplication.surfaceSwitchTitle);
  assert.ok(portal.portalStructure.sellerApplication.surfaceSwitchSeller);
  assert.ok(portal.portalStructure.sellerApplication.surfaceSwitchCommercial);
  assert.ok(portal.portalStructure.accountProfile.payoutTitle);
  const partners = JSON.parse(read(`locales/${locale}/partnersPortal.json`)) as {
    certifiedSalesPartner: { bank: Record<string, string> };
  };
  assert.ok(partners.certifiedSalesPartner.bank.partnerMissing);
  const settlement = JSON.parse(read(`locales/${locale}/partnersPortal.json`)) as {
    certifiedSalesPartner: { settlementLinks: Record<string, string> };
  };
  assert.match(
    settlement.certifiedSalesPartner.settlementLinks.payoutTitle,
    /commission|provisjon|provision|prowizj|комісі|comisi[oó]n/i,
  );
  assert.match(
    portal.portalStructure.accountProfile.payoutBody,
    /commission|provisjon|provision|prowizj|комісі|comisi[oó]n/i,
  );
}

console.log("p0-seller-journey-repair.contract.test.ts: ok");
