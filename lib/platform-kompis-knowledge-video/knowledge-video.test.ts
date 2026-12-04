import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPlatformKompisScope } from "@/lib/platform-kompis/scope";
import {
  buildKompisKnowledgeVideoRecommendations,
  evaluateKompisKnowledgeVideoEligibility,
  isKompisKnowledgeVideoPath,
  isValidYoutubeVideoId,
  mayAutoPublishKnowledgeImprovement,
  parseKompisKnowledgeVideo,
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

assert.equal(isKompisKnowledgeVideoPath("videos/demo/master-001.mp4"), true);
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
  join(process.cwd(), "docs/platform/sql-candidates/20261204210000_kompis_knowledge_video_admin_v1.sql"),
  "utf8",
);
assert.match(sql, /list_kompis_knowledge_videos_admin/);
assert.match(sql, /list_kompis_knowledge_videos_authorized/);
assert.match(sql, /record_kompis_knowledge_video_action/);
assert.match(sql, /empty_audiences/);
assert.match(sql, /public_approval_required/);
assert.match(sql, /merchant sales partner is intentionally excluded/i);
assert.doesNotMatch(sql, /values\s*\(\s*'Install/i);
assert.doesNotMatch(sql, /unonight/i);

console.log("knowledge-video.test.ts: ok");
