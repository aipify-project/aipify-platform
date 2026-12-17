/**
 * Deterministic labeled synthetic storefront journey.
 * No live OAuth, no Production writes, no economic activation.
 * Evidence label: SYNTHETIC_LABELED — not authenticated staging/production.
 */
import assert from "node:assert/strict";
import { planProductImport } from "./import-model";
import {
  validateCicProductPublish,
  validateCicProductPublishBulk,
} from "./publish-gate";
import {
  defaultCicAttributionPolicyProposal,
  evaluateCicAttributionEligibility,
} from "./attribution-policy";
import {
  buildCicCollectionShareLink,
  filterAuthorizedPublishedProducts,
  validateCicSellerCollection,
} from "./seller-collections";
import { decideCommissionSyncOverwrite } from "./commission-snapshot";
import { buildAgent1VerifiedPaymentHandoff } from "./payment-handoff";
import {
  clearOperationalRegisterForTests,
  listPublishedOperationalProducts,
  upsertOperationalCollection,
  upsertOperationalProduct,
  getOperationalCollection,
  OPERATIONAL_REGISTER_PERSISTENCE,
} from "./operational-register";
import { buildMerchantCicShareBundle } from "@/lib/sales-partner-commercial-product/merchant-sales-links";

const ORG = "org-synthetic-cic-journey";
const PROGRAM = "prog-synthetic-cic";

clearOperationalRegisterForTests(ORG);

// 1) Import mock catalog item stays draft — never auto-publish
{
  const decision = planProductImport({
    connectionId: "synthetic:shopify",
    providerId: "shopify",
    candidate: {
      externalProductId: "SYNTH-P1",
      externalVariantId: "SYNTH-V1",
      title: "[SYNTHETIC] Merino Scarf",
      description: "Labeled synthetic catalog item for local journey only.",
      imageUrl: "https://cdn.example/synthetic/scarf.png",
      sku: "SYNTH-SCARF",
      currency: "NOK",
      priceMinor: 49900,
      status: "active",
      sourceVersion: "synthetic_v1",
    },
    existing: null,
    preserveLocalOverrides: true,
  });
  assert.equal(decision.action, "insert");
  if (decision.action !== "insert") throw new Error("expected insert");
  assert.equal(decision.product.salesEligible, false);

  const draftRow = upsertOperationalProduct({
    organizationId: ORG,
    programId: PROGRAM,
    draft: {
      productName: decision.product.title,
      referencePriceMajor: decision.product.priceMinor / 100,
      currency: decision.product.currency,
      mode: "percent",
      fixedAmountMajor: null,
      percentRate: null,
      earningTrigger: "first_confirmed_payment",
      recurringStartPeriod: 1,
      recurringMaxPeriods: null,
      providerNamespace: "shopify",
      externalProductId: decision.product.externalProductId,
      externalVariantId: decision.product.externalVariantId,
      salesPageUrl: null,
      shortDescription: decision.product.description,
      imageUrl: decision.product.imageUrl,
      approvalDelayDays: null,
      manualApprovalRequired: true,
      isSubscriptionProduct: false,
      publicationStatus: "draft",
      excludeFromGeneralFallback: false,
    },
    mappingStatus: "mapped_variant",
    sourceProviderId: "shopify",
    sourceConnectionId: "synthetic:shopify",
  });
  assert.equal(draftRow.draft.publicationStatus, "draft");
  assert.equal(OPERATIONAL_REGISTER_PERSISTENCE, "session_operational_not_core");
}

// 2) Publish without commission fails; mixed bulk isolates failures
{
  const rows = listPublishedOperationalProducts({ organizationId: ORG, programId: PROGRAM });
  assert.equal(rows.length, 0);

  const noCommission = validateCicProductPublish({
    draft: {
      productName: "[SYNTHETIC] Merino Scarf",
      shortDescription: "Labeled synthetic catalog item for local journey only.",
      imageUrl: "https://cdn.example/synthetic/scarf.png",
      salesPageUrl: "https://store.example/synthetic/scarf",
      referencePriceMajor: 499,
      currency: "NOK",
      mode: "percent",
      percentRate: null,
      fixedAmountMajor: null,
      earningTrigger: "first_confirmed_payment",
      recurringStartPeriod: 1,
      recurringMaxPeriods: null,
      providerNamespace: "shopify",
      externalProductId: "SYNTH-P1",
      externalVariantId: "SYNTH-V1",
      publicationStatus: "published",
      manualApprovalRequired: true,
      isSubscriptionProduct: false,
      excludeFromGeneralFallback: false,
      approvalDelayDays: null,
    },
    sourceProductActive: true,
    eligibleVariantIds: ["SYNTH-V1"],
    requiresVariantSelection: true,
  });
  assert.equal(noCommission.ok, false);

  const bulk = validateCicProductPublishBulk([
    {
      draft: {
        productName: "[SYNTHETIC] Bad",
        mode: "percent",
        percentRate: null,
        currency: "NOK",
        publicationStatus: "draft",
      },
      sourceProductActive: true,
      eligibleVariantIds: [],
      requiresVariantSelection: false,
    },
    {
      draft: {
        productName: "[SYNTHETIC] Merino Scarf",
        shortDescription: "Labeled synthetic catalog item for local journey only.",
        imageUrl: "https://cdn.example/synthetic/scarf.png",
        salesPageUrl: "https://store.example/synthetic/scarf",
        referencePriceMajor: 499,
        currency: "NOK",
        mode: "percent",
        percentRate: 20,
        fixedAmountMajor: null,
        earningTrigger: "first_confirmed_payment",
        recurringStartPeriod: 1,
        recurringMaxPeriods: null,
        providerNamespace: "shopify",
        externalProductId: "SYNTH-P1",
        externalVariantId: "SYNTH-V1",
        publicationStatus: "published",
        manualApprovalRequired: true,
        isSubscriptionProduct: false,
        excludeFromGeneralFallback: false,
        approvalDelayDays: null,
      },
      sourceProductActive: true,
      eligibleVariantIds: ["SYNTH-V1"],
      requiresVariantSelection: true,
    },
  ]);
  assert.equal(bulk.failures.length, 1);
  assert.equal(bulk.published.length, 1);
}

// 3) Authorized publish → seller register only published + tenant/program
{
  const published = upsertOperationalProduct({
    organizationId: ORG,
    programId: PROGRAM,
    draft: {
      productName: "[SYNTHETIC] Merino Scarf",
      shortDescription: "Labeled synthetic catalog item for local journey only.",
      imageUrl: "https://cdn.example/synthetic/scarf.png",
      salesPageUrl: "https://store.example/synthetic/scarf",
      referencePriceMajor: 499,
      currency: "NOK",
      mode: "percent",
      percentRate: 20,
      fixedAmountMajor: null,
      earningTrigger: "first_confirmed_payment",
      recurringStartPeriod: 1,
      recurringMaxPeriods: null,
      providerNamespace: "shopify",
      externalProductId: "SYNTH-P1",
      externalVariantId: "SYNTH-V1",
      publicationStatus: "published",
      manualApprovalRequired: true,
      isSubscriptionProduct: false,
      excludeFromGeneralFallback: false,
      approvalDelayDays: null,
    },
    mappingStatus: "mapped_variant",
    sourceProviderId: "shopify",
  });
  assert.equal(published.draft.publicationStatus, "published");
  assert.ok(published.commissionSnapshot);

  // Second product stays draft — seller must not see it
  upsertOperationalProduct({
    organizationId: ORG,
    programId: PROGRAM,
    draft: {
      productName: "[SYNTHETIC] Hidden Draft",
      shortDescription: "Should not appear in seller register",
      imageUrl: "https://cdn.example/synthetic/hidden.png",
      salesPageUrl: "https://store.example/synthetic/hidden",
      referencePriceMajor: 100,
      currency: "NOK",
      mode: "fixed",
      fixedAmountMajor: 10,
      percentRate: null,
      earningTrigger: "first_confirmed_payment",
      recurringStartPeriod: 1,
      recurringMaxPeriods: null,
      providerNamespace: "shopify",
      externalProductId: "SYNTH-P2",
      externalVariantId: null,
      publicationStatus: "draft",
      manualApprovalRequired: true,
      isSubscriptionProduct: false,
      excludeFromGeneralFallback: false,
      approvalDelayDays: null,
    },
    mappingStatus: "mapped_product",
  });

  const sellerVisible = listPublishedOperationalProducts({
    organizationId: ORG,
    programId: PROGRAM,
  });
  assert.equal(sellerVisible.length, 1);
  assert.equal(sellerVisible[0]!.id, published.id);

  const filtered = filterAuthorizedPublishedProducts({
    tenantId: ORG,
    programId: PROGRAM,
    products: [
      { publicationStatus: "published", tenantId: ORG, programId: PROGRAM, id: "a" },
      { publicationStatus: "draft", tenantId: ORG, programId: PROGRAM, id: "b" },
      { publicationStatus: "published", tenantId: "other", programId: PROGRAM, id: "c" },
    ],
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]!.id, "a");
}

// 4) Curated collection resolves selected products only (not generic homepage)
{
  const published = listPublishedOperationalProducts({
    organizationId: ORG,
    programId: PROGRAM,
  });
  assert.equal(published.length, 1);
  const productId = published[0]!.id;

  const validated = validateCicSellerCollection({
    collectionId: "col-synth-1",
    sellerMembershipId: "seller-synth-1",
    tenantId: ORG,
    programId: PROGRAM,
    title: "[SYNTHETIC] Winter picks",
    items: [{ productId, publicationStatus: "published" }],
    shareToken: "synthTok01",
  });
  assert.equal(validated.ok, true);
  if (!validated.ok) throw new Error("collection validation failed");

  const saved = upsertOperationalCollection(ORG, validated.collection);
  const resolved = getOperationalCollection(ORG, saved.collectionId);
  assert.ok(resolved);
  assert.equal(resolved!.items.length, 1);
  assert.equal(resolved!.items[0]!.productId, productId);

  const share = buildCicCollectionShareLink({
    sellerMembershipId: "seller-synth-1",
    referralToken: "synthTok01",
    collectionId: saved.collectionId,
  });
  assert.equal(share.path, `/r/synthTok01/c/${saved.collectionId}`);
  assert.notEqual(share.path, "/r/synthTok01");

  const bundle = buildMerchantCicShareBundle({
    referralToken: "synthTok01",
    sellerMembershipId: "seller-synth-1",
    destinationUrl: "https://store.example/",
    productId,
    collectionId: saved.collectionId,
    productPath: "/synthetic/scarf",
  });
  assert.ok(bundle.product?.trackingHref.includes("aipify_sp=synthTok01"));
  assert.ok(bundle.collection?.path.includes(`/c/${saved.collectionId}`));
}

// 5) Commission snapshot locked against silent sync overwrite
{
  const published = listPublishedOperationalProducts({
    organizationId: ORG,
    programId: PROGRAM,
  })[0]!;
  const snap = published.commissionSnapshot!;
  const decision = decideCommissionSyncOverwrite({
    publicationStatus: "published",
    approvedSnapshot: {
      snapshotId: published.id,
      canonicalProductId: published.id,
      mode: snap.mode,
      fixedAmountMajor: snap.fixedAmountMajor,
      percentRate: snap.percentRate,
      currency: snap.currency,
      approvedAt: snap.approvedAt,
      approvedByActorId: "synthetic-actor",
    },
    incoming: {
      mode: "percent",
      fixedAmountMajor: null,
      percentRate: 5,
      currency: "NOK",
    },
  });
  assert.equal(decision.action, "conflict");
}

// 6) Unique seller attribution on synthetic verified order line — economic fail-closed
{
  const handoff = buildAgent1VerifiedPaymentHandoff({
    ownerTenantId: ORG,
    programId: PROGRAM,
    providerId: "shopify",
    providerStoreId: "synthetic-store",
    providerEventId: "evt-synth-1",
    economicOrderId: "ord-synth-1",
    billingPeriodId: null,
    paidCaptured: true,
    currency: "NOK",
    netEligibleMinor: 49900,
    salesLinkToken: "synthTok01",
    sellerMembershipId: "seller-synth-1",
    occurredAtIso: new Date().toISOString(),
    signatureValid: true,
    sourceIsPaymentAuthoritative: true,
  });
  assert.equal(handoff.ok, true);

  const policy = defaultCicAttributionPolicyProposal({
    touchModel: "last_eligible_click",
    windowDays: 30,
  });
  assert.equal(policy.economicActivation, "not_activated");

  const clickOnly = evaluateCicAttributionEligibility(policy, {
    redirectTokenPresent: true,
    consentGranted: true,
    checkoutMetadataPresent: false,
    verifiedOrderLineCount: 0,
    paymentVerified: false,
    withinWindow: true,
    duplicateOfExisting: false,
  });
  assert.equal(clickOnly.eligible, false);
  assert.equal(clickOnly.reason, "missing_checkout_metadata");

  const paymentAlone = evaluateCicAttributionEligibility(policy, {
    redirectTokenPresent: true,
    consentGranted: true,
    checkoutMetadataPresent: true,
    verifiedOrderLineCount: 0,
    paymentVerified: true,
    withinWindow: true,
    duplicateOfExisting: false,
  });
  assert.equal(paymentAlone.eligible, false);
  assert.equal(paymentAlone.reason, "no_verified_order_lines");

  const fullEvidenceStillBlocked = evaluateCicAttributionEligibility(policy, {
    redirectTokenPresent: true,
    consentGranted: true,
    checkoutMetadataPresent: true,
    verifiedOrderLineCount: 1,
    paymentVerified: true,
    withinWindow: true,
    duplicateOfExisting: false,
  });
  assert.equal(fullEvidenceStillBlocked.eligible, false);
  assert.equal(fullEvidenceStillBlocked.reason, "policy_not_economically_activated");

  const duplicate = evaluateCicAttributionEligibility(policy, {
    redirectTokenPresent: true,
    consentGranted: true,
    checkoutMetadataPresent: true,
    verifiedOrderLineCount: 1,
    paymentVerified: true,
    withinWindow: true,
    duplicateOfExisting: true,
  });
  assert.equal(duplicate.reason, "duplicate_event");
}

clearOperationalRegisterForTests(ORG);
console.log("operational-journey.test.ts: SYNTHETIC_LABELED PASS");
