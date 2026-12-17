import assert from "node:assert/strict";
import {
  defaultCicAttributionPolicyProposal,
  evaluateCicAttributionEligibility,
} from "./attribution-policy";
import {
  decideCommissionSyncOverwrite,
  type CicCommissionSnapshot,
} from "./commission-snapshot";
import { prepareCicAuthorizeFlow } from "./authorize-prep";
import {
  validateCicProductPublish,
  validateCicProductPublishBulk,
} from "./publish-gate";
import {
  buildCicCollectionShareLink,
  buildCicGeneralStoreReferralLink,
  buildCicProductShareLink,
  filterAuthorizedPublishedProducts,
  validateCicSellerCollection,
} from "./seller-collections";
import { filterCicProviders, listCicProviders } from "./registry";
import { planProductImport } from "./import-model";

// Launch prioritization — payments hidden by default
{
  const primary = filterCicProviders({ category: "all" });
  assert.equal(primary.some((p) => p.launchPriority === "payment_dormant"), false);
  assert.equal(primary.filter((p) => p.launchPriority === "primary_storefront").length, 2);
  assert.equal(
    primary.filter((p) => p.launchPriority === "established_storefront").length,
    4,
  );
  assert.equal(
    primary.filter((p) => p.launchPriority === "referral_attribution").length,
    3,
  );
  const payments = filterCicProviders({ category: "payments" });
  assert.equal(payments.length, 6);
  assert.ok(payments.every((p) => p.phaseAStatus === "unavailable"));
  assert.equal(listCicProviders().length, 15);
}

// Import stays draft / not sales-eligible
{
  const decision = planProductImport({
    connectionId: "conn-1",
    providerId: "shopify",
    candidate: {
      externalProductId: "p1",
      externalVariantId: null,
      title: "Demo",
      description: "Desc",
      imageUrl: "https://cdn.example/p.png",
      sku: "SKU",
      currency: "NOK",
      priceMinor: 10000,
      status: "active",
      sourceVersion: "v1",
    },
    existing: null,
    preserveLocalOverrides: true,
  });
  assert.equal(decision.action, "insert");
  if (decision.action === "insert") {
    assert.equal(decision.product.salesEligible, false);
  }
}

// Publish gate — missing fields fail; bulk isolates failures
{
  const fail = validateCicProductPublish({
    draft: {
      productName: "Scarf",
      mode: "percent",
      percentRate: null,
      currency: "NOK",
      publicationStatus: "draft",
    },
    sourceProductActive: true,
    eligibleVariantIds: [],
    requiresVariantSelection: false,
  });
  assert.equal(fail.ok, false);

  const pass = validateCicProductPublish({
    draft: {
      productName: "Scarf",
      shortDescription: "Warm merino scarf",
      imageUrl: "https://cdn.example/scarf.png",
      salesPageUrl: "https://store.example/scarf",
      referencePriceMajor: 499,
      currency: "NOK",
      mode: "percent",
      percentRate: 20,
      fixedAmountMajor: null,
      earningTrigger: "first_confirmed_payment",
      recurringStartPeriod: 1,
      recurringMaxPeriods: null,
      providerNamespace: "shopify",
      externalProductId: "gid://shopify/Product/1",
      externalVariantId: null,
      approvalDelayDays: null,
      manualApprovalRequired: true,
      isSubscriptionProduct: false,
      publicationStatus: "draft",
      excludeFromGeneralFallback: false,
    },
    sourceProductActive: true,
    eligibleVariantIds: [],
    requiresVariantSelection: false,
  });
  assert.equal(pass.ok, true);

  const bulk = validateCicProductPublishBulk([
    {
      draft: { productName: "" },
      sourceProductActive: true,
      eligibleVariantIds: [],
      requiresVariantSelection: false,
    },
    {
      draft: {
        productName: "Tote",
        shortDescription: "Canvas tote",
        imageUrl: "https://cdn.example/tote.png",
        salesPageUrl: "https://store.example/tote",
        referencePriceMajor: 299,
        currency: "NOK",
        mode: "fixed",
        fixedAmountMajor: 50,
        percentRate: null,
        earningTrigger: "first_confirmed_payment",
        recurringStartPeriod: 1,
        recurringMaxPeriods: null,
        providerNamespace: "shopify",
        externalProductId: "gid://shopify/Product/2",
        externalVariantId: null,
        approvalDelayDays: 0,
        manualApprovalRequired: false,
        isSubscriptionProduct: false,
        publicationStatus: "draft",
        excludeFromGeneralFallback: false,
      },
      sourceProductActive: true,
      eligibleVariantIds: [],
      requiresVariantSelection: false,
    },
  ]);
  assert.equal(bulk.published.length, 1);
  assert.equal(bulk.failures.length, 1);
  assert.equal(bulk.published[0]?.index, 1);
}

// Attribution proposal never activates economics; window default unset
{
  const unset = defaultCicAttributionPolicyProposal();
  assert.equal(unset.windowDays, null);
  const policy = defaultCicAttributionPolicyProposal({ windowDays: 30 });
  assert.equal(policy.windowDays, 30);
  assert.equal(policy.economicActivation, "not_activated");
  assert.equal(policy.commissionFromClickAlone, false);
  const decision = evaluateCicAttributionEligibility(policy, {
    redirectTokenPresent: true,
    consentGranted: true,
    checkoutMetadataPresent: true,
    verifiedOrderLineCount: 2,
    paymentVerified: true,
    withinWindow: true,
    duplicateOfExisting: false,
  });
  assert.equal(decision.eligible, false);
  assert.equal(decision.reason, "policy_not_economically_activated");
}

// Commission snapshot lock
{
  const snap: CicCommissionSnapshot = {
    snapshotId: "snap-1",
    canonicalProductId: "prod-1",
    mode: "percent",
    fixedAmountMajor: null,
    percentRate: 20,
    currency: "NOK",
    approvedAt: "2026-12-05T00:00:00.000Z",
    approvedByActorId: "actor-1",
  };
  const locked = decideCommissionSyncOverwrite({
    publicationStatus: "published",
    approvedSnapshot: snap,
    incoming: {
      mode: "percent",
      fixedAmountMajor: null,
      percentRate: 25,
      currency: "NOK",
    },
  });
  assert.equal(locked.action, "conflict");
  const same = decideCommissionSyncOverwrite({
    publicationStatus: "published",
    approvedSnapshot: snap,
    incoming: {
      mode: "percent",
      fixedAmountMajor: null,
      percentRate: 20,
      currency: "NOK",
    },
  });
  assert.equal(same.action, "preserve_approved");
}

// Seller collections + links
{
  const productLink = buildCicProductShareLink({
    sellerMembershipId: "sm-1",
    referralToken: "tok",
    productId: "p1",
  });
  assert.equal(productLink.path, "/r/tok/p/p1");
  const general = buildCicGeneralStoreReferralLink({
    sellerMembershipId: "sm-1",
    referralToken: "tok",
  });
  assert.equal(general.path, "/r/tok");
  const collectionLink = buildCicCollectionShareLink({
    sellerMembershipId: "sm-1",
    referralToken: "tok",
    collectionId: "col-1",
  });
  assert.equal(collectionLink.path, "/r/tok/c/col-1");

  const ok = validateCicSellerCollection({
    collectionId: "col-1",
    sellerMembershipId: "sm-1",
    tenantId: "t1",
    programId: "prog-1",
    title: "Winter picks",
    items: [
      { productId: "p1", publicationStatus: "published" },
      { productId: "p2", publicationStatus: "published" },
    ],
    shareToken: "tok",
  });
  assert.equal(ok.ok, true);

  const filtered = filterAuthorizedPublishedProducts({
    tenantId: "t1",
    programId: "prog-1",
    products: [
      { publicationStatus: "published", tenantId: "t1", programId: "prog-1" },
      { publicationStatus: "draft", tenantId: "t1", programId: "prog-1" },
      { publicationStatus: "published", tenantId: "other", programId: "prog-1" },
    ],
  });
  assert.equal(filtered.length, 1);
}

// Authorize prep — no live OAuth
{
  const shopify = prepareCicAuthorizeFlow("shopify");
  assert.equal(typeof shopify.liveOAuth, "boolean");
  assert.equal(shopify.method, "oauth2");
  const woo = prepareCicAuthorizeFlow("woocommerce");
  assert.equal(typeof woo.liveOAuth, "boolean");
  assert.equal(woo.method, "api_key");

  assert.equal(woo.method, "api_key");
  const stripe = prepareCicAuthorizeFlow("stripe");
  assert.equal(stripe.method, "not_prepared");
}

console.log("commerce-integration-center attribution-publish: ok");
