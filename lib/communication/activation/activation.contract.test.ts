import assert from "node:assert/strict";
import {
  MARKETING_FOOTER_POLICY_ACTIVATED,
  assertMarketingFooterPolicyActivated,
  evaluateMarketingFooterPolicy,
} from "./marketing-footer-policy";
import {
  AIPIFY_RESEND_SEND_MX_OBSERVED,
  AIPIFY_RESEND_SEND_SPF_EXPECTED,
  buildResendDnsPreflight,
  isResendApiKeyConfigured,
  parseDmarcPolicy,
  parseMxExchange,
  spfIncludesResendPath,
} from "./resend-preflight";
import {
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST,
  gateSharedSystemEmailTransport,
  isSharedSystemEmailAllowlisted,
} from "./transport-allowlist";
import {
  BOUNDED_TEST_SEND_ACTIVATED,
  prepareBoundedSystemEmailTest,
} from "./bounded-test-send";
import {
  EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED,
  classifyLikelyEmailScanner,
  recordEmailSalepartnerTrackHit,
  resetEmailSalepartnerTrackProcessCountersForTests,
} from "./email-salepartner-track-persistence";
import { buildMatrixVerificationSnapshot } from "./matrix-verification";
import {
  filterNewsletterAudienceCandidates,
  getNewsletterActivationReadiness,
} from "./newsletter-activation";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  assertSharedSystemEmailNotSent,
} from "@/lib/communication/shared-system-email-events";

assert.equal(MARKETING_FOOTER_POLICY_ACTIVATED, true);
assertMarketingFooterPolicyActivated();
assert.equal(
  evaluateMarketingFooterPolicy({
    recipientMarketingPermission: true,
    transactionalRequired: false,
  }).allowed,
  true,
);
assert.equal(
  evaluateMarketingFooterPolicy({
    recipientMarketingPermission: false,
    transactionalRequired: false,
  }).reason,
  "no_marketing_permission",
);
assert.equal(
  evaluateMarketingFooterPolicy({
    recipientMarketingPermission: true,
    transactionalRequired: true,
  }).reason,
  "transactional_required",
);

assert.equal(parseDmarcPolicy("v=DMARC1; p=none"), "none");
assert.equal(spfIncludesResendPath("v=spf1 include:_spf.domeneshop.no ~all"), false);
assert.equal(spfIncludesResendPath(AIPIFY_RESEND_SEND_SPF_EXPECTED), true);
assert.equal(
  parseMxExchange(`10 ${AIPIFY_RESEND_SEND_MX_OBSERVED}.`)?.exchange,
  AIPIFY_RESEND_SEND_MX_OBSERVED,
);

const preflight = buildResendDnsPreflight({
  apexSpfTxt: "v=spf1 include:_spf.domeneshop.no ~all",
  sendSpfTxt: AIPIFY_RESEND_SEND_SPF_EXPECTED,
  sendMxData: `10 ${AIPIFY_RESEND_SEND_MX_OBSERVED}.`,
  dmarcTxt: "v=DMARC1; p=none",
  resendDkimTxt: "p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDCtest",
  resendApiKeyConfiguredOnProcess: isResendApiKeyConfigured(),
});
assert.equal(preflight.resendDkimPublicKeyPresent, true);
assert.equal(preflight.sendSpfOk, true);
assert.equal(preflight.sendMxOk, true);
assert.equal(preflight.apexSpfPreservesExistingProvider, true);
assert.equal(preflight.dnsRecordsReady, true);

assert.equal(SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED, true);
assert.equal(SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED, false);
assertSharedSystemEmailNotSent();
assert.ok(SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST.length >= 6);
assert.equal(isSharedSystemEmailAllowlisted("support_public_reply"), true);

const gateOk = gateSharedSystemEmailTransport({
  event: "support_public_reply",
  recipientCount: 1,
});
assert.equal(gateOk.ok, true);

const gateBulk = gateSharedSystemEmailTransport({
  event: "support_public_reply",
  recipientCount: 2,
});
assert.equal(gateBulk.ok, false);
if (!gateBulk.ok) assert.equal(gateBulk.reason, "bulk_forbidden");

assert.equal(BOUNDED_TEST_SEND_ACTIVATED, false);
assert.equal(
  prepareBoundedSystemEmailTest({
    locale: "en",
    requestedRecipient: "owner@example.com",
    includeRecruitmentCta: true,
  }).ok,
  false,
);

assert.equal(EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED, false);
assert.equal(classifyLikelyEmailScanner("GoogleImageProxy"), true);
assert.equal(classifyLikelyEmailScanner("Mozilla/5.0 (Macintosh)"), false);
resetEmailSalepartnerTrackProcessCountersForTests();
const hit = recordEmailSalepartnerTrackHit({ userAgent: "Mozilla/5.0" });
assert.equal(hit.recorded, false);
assert.equal(hit.persistenceActivated, false);

const matrix = buildMatrixVerificationSnapshot({
  trackHttpStatus: 302,
  resendReady: true,
});
assert.deepEqual(matrix.directionsPresent, ["A", "B", "C", "D", "E", "F"]);
assert.ok(matrix.remainingOwnerApprovals.includes("YES_V22_BOUNDED_TEST_SEND:<exact-recipient>"));

const news = getNewsletterActivationReadiness();
assert.equal(news.readyToActivate, false);
assert.equal(news.audience.includeExternalMerchantSellersByDefault, false);
assert.deepEqual(news.proposedSchedule.daysOfMonth, [1, 15]);

const filtered = filterNewsletterAudienceCandidates([
  {
    recipientRef: "a",
    addressKey: "a@example.com",
    isAppCustomer: true,
    isGrowthPartner: true,
    isExternalMerchantSellerOnly: false,
    marketingPermission: true,
    unsubscribed: false,
  },
  {
    recipientRef: "a",
    addressKey: "a@example.com",
    isAppCustomer: false,
    isGrowthPartner: true,
    isExternalMerchantSellerOnly: false,
    marketingPermission: true,
    unsubscribed: false,
  },
  {
    recipientRef: "s",
    addressKey: "seller@example.com",
    isAppCustomer: false,
    isGrowthPartner: false,
    isExternalMerchantSellerOnly: true,
    marketingPermission: true,
    unsubscribed: false,
  },
]);
assert.equal(filtered.length, 1);

console.log("activation.contract.test.ts: ok");
