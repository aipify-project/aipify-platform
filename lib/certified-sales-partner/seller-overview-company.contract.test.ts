import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  defaultSellerCompanyScope,
  resolveSellerCompanyScope,
  sellerCompanyInitials,
} from "../sales-partner-commercial-product/seller-company-scope";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("seller overview keeps six KPIs and a measured campaign summary", () => {
  const panel = read("components/app/sales-partner-commercial/ApprovedSellerOverviewPanel.tsx");
  const summary = read("components/app/sales-partner-commercial/ApprovedSellerCampaignSummary.tsx");
  const page = read("app/app/sales-partner/page.tsx");
  assert.match(panel, /labels\.potentialCustomers/);
  assert.match(panel, /labels\.customers/);
  assert.match(panel, /labels\.registeredSales/);
  assert.match(panel, /labels\.pendingCommission/);
  assert.match(panel, /labels\.earnedCommission/);
  assert.match(panel, /labels\.paidCommission/);
  assert.match(panel, /ApprovedSellerCampaignSummary/);
  assert.match(panel, /SellerCompanyScopeBar/);
  assert.match(panel, /useSellerCompanyScope/);
  assert.match(summary, /useCspCampaignStats/);
  assert.match(page, /readSellerAuthorizedCompaniesForPanel/);
  assert.match(page, /if \(!companiesRead\.ok\)/);
  assert.doesNotMatch(panel, /<select/);
});

test("seller company scope defaults, rejects stale ids, and keeps initials", () => {
  const companies = [
    {
      companyId: "company-b",
      displayName: "Authorized Company",
      logoUrl: null,
      referralToken: null,
      referralChannel: null,
    },
  ];
  assert.equal(defaultSellerCompanyScope([]), "aipify");
  assert.equal(defaultSellerCompanyScope(companies), "all");
  assert.equal(resolveSellerCompanyScope("missing", companies), "all");
  assert.equal(resolveSellerCompanyScope("company-b", companies), "company-b");
  assert.equal(resolveSellerCompanyScope("all", []), "aipify");
  assert.equal(sellerCompanyInitials("Authorized Company"), "AC");
});

test("seller leads, customers, products, campaigns, sales, and commissions share company scope", () => {
  const leads = read("components/partners-portal/CertifiedSalesPartnerLeadsPanel.tsx");
  const customers = read("components/partners-portal/CertifiedSalesPartnerCustomersPanel.tsx");
  const products = read("components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx");
  const campaigns = read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx");
  const salesPage = read("app/app/sales-partner/pipeline/page.tsx");
  const commissionsPage = read("app/app/sales-partner/commissions/page.tsx");
  assert.match(leads, /CspCampaignProductCombobox/);
  assert.match(customers, /CspCampaignProductCombobox/);
  assert.match(leads, /useSellerCompanyScope/);
  assert.match(customers, /useSellerCompanyScope/);
  assert.match(products, /SellerCompanyScopeBar/);
  assert.match(campaigns, /useSellerCompanyScope/);
  assert.match(salesPage, /SellerCompanyScopedSection/);
  assert.match(commissionsPage, /SellerCompanyScopedSection/);
  assert.doesNotMatch(leads, /<select/);
  assert.doesNotMatch(customers, /<select/);
  assert.match(read("app/app/sales-partner/leads/page.tsx"), /readSellerAuthorizedCompaniesForPanel/);
  assert.match(read("app/app/sales-partner/customers/page.tsx"), /readSellerAuthorizedCompaniesForPanel/);
  assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /readSellerAuthorizedCompaniesForPanel/);
  assert.match(read("app/app/sales-partner/leads/page.tsx"), /if \(!companiesRead\.ok\)/);
  assert.match(read("app/app/sales-partner/customers/page.tsx"), /if \(!companiesRead\.ok\)/);
  assert.match(read("app/app/sales-partner/pipeline/page.tsx"), /if \(!companiesRead\.ok\)/);
  assert.match(read("app/app/sales-partner/commissions/page.tsx"), /readSellerAuthorizedCompaniesForPanel/);
  assert.match(read("app/app/sales-partner/commissions/page.tsx"), /if \(!companiesRead\.ok\)/);
  assert.doesNotMatch(read("app/app/sales-partner/sales-page/page.tsx"), /SellerCompanyScopeBar/);
});

test("stale or unauthorized company scope never becomes a create scope", () => {
  const campaigns = read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx");
  assert.match(campaigns, /if \(next === "all"\) return;/);
  assert.match(campaigns, /createCompanyId/);
  const scope = read("lib/sales-partner-commercial-product/seller-company-scope.ts");
  assert.match(scope, /never an implicit create/);
});
