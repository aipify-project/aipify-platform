import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPlatformKompisScope } from "@/lib/platform-kompis/scope";
import {
  assertNoSupportSecretStoreAccess,
  attachKompisKnowledgeVideosToAsk,
  authorizeKompisKnowledgeVideoSignedPlayback,
  buildKompisFeedbackLearningSignal,
  buildKompisInstallGuidanceBundle,
  buildKompisKnowledgeVideoRecommendations,
  draftSuggestionFromGroupedSignals,
  evaluateKompisKnowledgeVideoEligibility,
  gateTextForGlobalLearning,
  isKompisKnowledgeVideoPath,
  isValidYoutubeVideoId,
  KOMPIS_VIDEO_RECORDING_PLAN,
  listKompisKnowledgeVideoCaptionLocales,
  listKompisKnowledgeVideoProductRefs,
  mayAutoPublishKnowledgeImprovement,
  mayTreatUnlistedYoutubeAsPrivateAccess,
  parseKompisKnowledgeVideo,
  sanitizeKompisKnowledgeAnalyticsPayload,
  validateKompisKnowledgeVideoUpload,
  type KompisKnowledgeVideo,
} from "./index";

const baseVideo: KompisKnowledgeVideo = {
  id: "11111111-1111-1111-1111-111111111111",
  title: "Install Kompis on Shopify",
  description: "Silent master with numbered steps",
  status: "published_internal",
  source: "youtube_id",
  youtubeVideoId: "dQw4w9WgXcQ",
  storagePath: null,
  thumbnailUrl: null,
  durationSeconds: 125,
  audiences: ["app_customer"],
  productRefs: ["kompis_web"],
  panelRefs: ["install"],
  programScope: null,
  locales: [],
  captionLocales: ["en", "no"],
  versionLabel: "1",
  ownerLabel: "platform",
  publicPublishApproved: false,
  updatedAt: new Date().toISOString(),
  publishedAt: new Date().toISOString(),
};

assert.equal(isValidYoutubeVideoId("dQw4w9WgXcQ"), true);
assert.equal(isValidYoutubeVideoId("bad"), false);
assert.equal(validateKompisKnowledgeVideoUpload({
  source: "youtube_id",
  youtubeVideoId: "dQw4w9WgXcQ",
}).ok, true);
assert.equal(validateKompisKnowledgeVideoUpload({
  source: "upload_mp4",
  mimeType: "video/mp4",
  byteSize: 1024,
}).ok, true);
assert.equal(validateKompisKnowledgeVideoUpload({
  source: "upload_mp4",
  mimeType: "application/pdf",
  byteSize: 1024,
}).ok, false);

assert.equal(
  isKompisKnowledgeVideoPath("videos/11111111-1111-4111-8111-111111111111/v1/master-001.mp4"),
  true,
);
assert.equal(isKompisKnowledgeVideoPath("videos/demo/master-001.mp4"), false);
assert.equal(isKompisKnowledgeVideoPath("../secret.mp4"), false);

const appScope = buildPlatformKompisScope({ workspace: "app", locale: "en" });
assert.equal(
  evaluateKompisKnowledgeVideoEligibility(baseVideo, appScope, {
    allowedProductRefs: ["kompis_web"],
    allowedPanelRefs: ["install"],
  }).allowed,
  true,
);

const merchantScope = buildPlatformKompisScope({
  workspace: "merchant_sales_partner",
  locale: "en",
});
assert.equal(
  evaluateKompisKnowledgeVideoEligibility(baseVideo, merchantScope).allowed,
  false,
);

const internalOnly: KompisKnowledgeVideo = {
  ...baseVideo,
  audiences: ["platform_admin", "growth_partner"],
  productRefs: [],
  panelRefs: [],
};
assert.equal(
  evaluateKompisKnowledgeVideoEligibility(internalOnly, merchantScope).allowed,
  false,
);
assert.equal(
  evaluateKompisKnowledgeVideoEligibility(
    internalOnly,
    buildPlatformKompisScope({ workspace: "growth_partner", locale: "en" }),
  ).allowed,
  true,
);

const publicNeedsApproval: KompisKnowledgeVideo = {
  ...baseVideo,
  status: "published_public",
  publicPublishApproved: false,
  audiences: ["public_aipify"],
};
assert.equal(
  evaluateKompisKnowledgeVideoEligibility(
    publicNeedsApproval,
    buildPlatformKompisScope({ workspace: "public", locale: "en" }),
  ).allowed,
  false,
);

const draftBlocked: KompisKnowledgeVideo = { ...baseVideo, status: "draft" };
assert.equal(evaluateKompisKnowledgeVideoEligibility(draftBlocked, appScope).allowed, false);

assert.equal(mayAutoPublishKnowledgeImprovement(), false);

const parsed = parseKompisKnowledgeVideo({
  id: baseVideo.id,
  title: baseVideo.title,
  description: baseVideo.description,
  status: "published_internal",
  source: "youtube_id",
  youtube_video_id: "dQw4w9WgXcQ",
  audiences: ["app_customer"],
  product_refs: ["kompis_web"],
  panel_refs: ["install"],
  version_label: "1",
  owner_label: "platform",
  updated_at: baseVideo.updatedAt,
});
assert.ok(parsed);
assert.equal(parsed?.youtubeVideoId, "dQw4w9WgXcQ");

const recommendations = buildKompisKnowledgeVideoRecommendations(
  [baseVideo, draftBlocked],
  appScope,
  { allowedProductRefs: ["kompis_web"], allowedPanelRefs: ["install"] },
);
assert.equal(recommendations.length, 1);
assert.equal(recommendations[0]?.canonicalOpen.kind, "youtube");

const sql = readFileSync(
  join(
    process.cwd(),
    "docs/platform/sql-candidates/20261204224500_kompis_knowledge_video_admin_v3_1_final.sql",
  ),
  "utf8",
);
assert.match(sql, /list_kompis_knowledge_videos_admin/);
assert.match(sql, /_kompis_knowledge_video_filter_internal/);
assert.match(sql, /record_kompis_knowledge_video_action/);
assert.match(sql, /empty_audiences/);
assert.match(sql, /public_approval_required/);
assert.match(sql, /merchant_excluded|denied_merchant_excluded/);
assert.match(sql, /approve_public/);
assert.match(sql, /_kompis_knowledge_video_locale_format_ok/);
assert.match(sql, /_kel278_require_platform_admin/);
assert.match(sql, /grant execute on function public\._kompis_knowledge_video_filter_internal[\s\S]*to service_role/);
assert.doesNotMatch(sql, /array\['en', 'no', 'sv', 'da', 'pl', 'uk', 'es'\]/);
assert.doesNotMatch(sql, /grant execute on function public\.list_kompis_knowledge_videos_authorized/i);
assert.doesNotMatch(sql, /values\s*\(\s*'Install/i);
assert.doesNotMatch(sql, /unonight/i);

assert.equal(gateTextForGlobalLearning("sk-abcdefghijklmnopqrstuvwxyz").ok, false);
assert.equal(gateTextForGlobalLearning("How do I install Kompis?").ok, true);
assert.equal(assertNoSupportSecretStoreAccess(), false);

const signalA = buildKompisFeedbackLearningSignal({
  outcome: "knowledge_gap",
  locale: "en",
  workspace: "app",
  productRef: "kompis_web",
  questionRaw: "How do I install Kompis on Shopify?",
});
assert.equal(signalA.ok, true);
const signalB = buildKompisFeedbackLearningSignal({
  outcome: "thumbs_down",
  locale: "no",
  workspace: "app",
  productRef: "kompis_web",
  questionRaw: "How do I install Kompis on Shopify?",
});
assert.equal(signalB.ok, true);
if (signalA.ok && signalB.ok) {
  assert.equal(signalA.signal.groupKey, signalB.signal.groupKey);
  const draft = draftSuggestionFromGroupedSignals([signalA.signal, signalB.signal]);
  assert.ok(draft);
  assert.equal(draft?.autoPublish, false);
  assert.equal(draft?.requiresHumanApproval, true);
}

assert.ok(listKompisKnowledgeVideoProductRefs().includes("kompis_web"));
assert.ok(listKompisKnowledgeVideoCaptionLocales().includes("en"));
assert.ok(listKompisKnowledgeVideoCaptionLocales().includes("uk"));
assert.equal(mayTreatUnlistedYoutubeAsPrivateAccess(), false);
assert.ok(KOMPIS_VIDEO_RECORDING_PLAN.every((item) => item.status === "planned_storyboard"));

const analytics = sanitizeKompisKnowledgeAnalyticsPayload({
  event: "kompis_video_start",
  workspace: "app",
  locale: "en",
  videoId: baseVideo.id,
  consentGranted: true,
  dedupeKey: "d1",
});
assert.equal(analytics.ok, true);
assert.equal(
  sanitizeKompisKnowledgeAnalyticsPayload({
    event: "kompis_video_start",
    workspace: "app",
    locale: "en",
    consentGranted: false,
    dedupeKey: "d1",
  }).ok,
  false,
);

const guidance = buildKompisInstallGuidanceBundle([
  {
    check: "widget_operative",
    status: "unknown",
    explanation: "Widget operative status not verified in this session.",
  },
]);
assert.equal(guidance.supportSecretStoreAccessible, false);
assert.equal(guidance.hardCodedPriceForbidden, true);

assert.deepEqual(
  attachKompisKnowledgeVideosToAsk({
    scope: appScope,
    videos: [baseVideo],
    allowedProductRefs: ["kompis_web"],
    allowedPanelRefs: ["install"],
  }),
  [],
);

const signed = authorizeKompisKnowledgeVideoSignedPlayback({
  video: {
    ...baseVideo,
    source: "upload_mp4",
    youtubeVideoId: null,
    storagePath: "videos/11111111-1111-4111-8111-111111111111/v1/master.mp4",
  },
  scope: appScope,
  allowedProductRefs: ["kompis_web"],
  allowedPanelRefs: ["install"],
});
assert.equal(signed.ok, false);
assert.equal(signed.ok === false && signed.reason, "persistence_required");

console.log("knowledge-video.test.ts: ok");
