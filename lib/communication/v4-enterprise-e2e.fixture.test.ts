/**
 * Authorized non-production V4 E2E fixture — no live transport, no Production writes.
 */
import assert from "node:assert/strict";
import {
  advancePlatformEmailStudioApproval,
  applyKompisToPlatformSession,
  assertPlatformEmailStudioSendDisarmed,
  listPlatformEmailStudioLibrary,
  openPlatformEmailStudioSession,
  previewPlatformEmailStudioSession,
} from "@/lib/email-studio/platform-workspace";
import {
  applyLocaleVariantToDraft,
  buildAllLocaleTranslationDrafts,
  markEmailStudioTranslationReviewed,
} from "@/lib/email-studio/translation-workflow";
import {
  advanceNewsletterLifecycle,
  buildNewsletterAudienceSnapshot,
  createNewsletterCampaignDraft,
  newsletterScheduleReadModel,
  previewNewsletterCampaign,
} from "@/lib/communication/newsletter-management";
import { consumeBookingCommunicationHandoff } from "@/lib/communication/booking-intent-consumer";
import { decideOperationalAlertRate } from "@/lib/communication/operational-monitoring/rate-controls";
import { assertAllAutomationHandlersDisarmed } from "@/lib/communication/domain-automation-registry";
import { COMMUNICATION_MATRIX_AUTOMATION_BINDINGS } from "@/lib/communication/communication-matrix";
import { buildOperationalTelemetryBundle } from "@/lib/platform/control-center/operational-telemetry";
import { BOOKING_OPS_EVENT_VERSION } from "@/lib/appointment-booking-engine/v2/ops-events";

assert.equal(assertAllAutomationHandlersDisarmed(), true);
assert.equal(COMMUNICATION_MATRIX_AUTOMATION_BINDINGS.length, 6);

const library = listPlatformEmailStudioLibrary();
assert.ok(library.length >= 5);
const opened = openPlatformEmailStudioSession({
  templateKey: library[0]!.templateKey,
  locale: "en",
});
assert.ok(!("ok" in opened && opened.ok === false));
let session = opened as Exclude<typeof opened, { ok: false }>;

session = applyKompisToPlatformSession(session, {
  action: "more_professional",
  field: "body",
});
assert.equal(session.kompisApplied, true);

const reviewed = advancePlatformEmailStudioApproval(session, "reviewed");
assert.equal(reviewed.ok, true);
if (reviewed.ok) session = reviewed.session;

const approved = advancePlatformEmailStudioApproval(session, "approved_inactive");
assert.equal(approved.ok, true);
if (approved.ok) session = approved.session;

assert.equal(assertPlatformEmailStudioSendDisarmed(session), true);
const preview = previewPlatformEmailStudioSession(session);
assert.equal(preview.ok, true);
if (preview.ok) assert.ok(preview.html.includes("<"));
assert.equal(preview.sendArmed, false);

const variants = buildAllLocaleTranslationDrafts(session.working);
assert.ok(variants.length >= 6);
const noVariant = markEmailStudioTranslationReviewed(
  variants.find((v) => v.locale === "no")!,
);
const translated = applyLocaleVariantToDraft(session.working, noVariant);
assert.equal(translated.locale, "no");

const news = createNewsletterCampaignDraft({
  locale: "en",
  intro: "Authorized fixture newsletter intro for V4 E2E.",
});
const newsApproved = advanceNewsletterLifecycle(news, "approved");
assert.equal(newsApproved.lifecycle, "approved");
assert.equal(newsApproved.scheduleActivated, false);
const newsPreview = previewNewsletterCampaign(newsApproved);
assert.equal(newsPreview.ok, true);
const audience = buildNewsletterAudienceSnapshot();
assert.equal(audience.eligibleCountVerified, false);
const schedule = newsletterScheduleReadModel();
assert.equal(schedule.scheduleActivated, false);

const booking = consumeBookingCommunicationHandoff({
  tenantId: "fixture-tenant",
  opsEvents: [
    {
      version: BOOKING_OPS_EVENT_VERSION,
      kind: "reservation_cancelled",
      tenantId: "fixture-tenant",
      correlationId: "corr-fixture",
      idempotencyKey: "ops-fixture-1",
      occurredAtIso: new Date().toISOString(),
      alertSendArmed: false,
      payload: { reservationId: "res-1" },
    },
  ],
  reminderIntents: [
    {
      intentId: "rem-1",
      tenantId: "fixture-tenant",
      reservationId: "res-1",
      channelHint: "email",
      scheduledForIso: new Date().toISOString(),
      sendArmed: false,
      idempotencyKey: "rem-fixture-1",
    },
  ],
});
assert.equal(booking.ok, true);
if (booking.ok) assert.ok(booking.suppressedObsolete >= 1);

const rate = decideOperationalAlertRate({
  eventKey: "email_delivery_failed",
  recordRef: "fixture-ref",
  severity: "warning",
  recentCountInWindow: 0,
  lastEmittedAtIso: null,
});
assert.equal(rate.ok, true);

const telemetry = buildOperationalTelemetryBundle();
assert.equal(telemetry.liveCountsVerified, false);
assert.equal(telemetry.costs.actualSpendVerified, false);
assert.ok(telemetry.services.some((s) => s.id === "email"));
assert.ok(telemetry.automationHandlerCount >= 10);

console.log("communication/v4-enterprise-e2e.fixture.test.ts: ok");
