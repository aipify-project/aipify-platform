/**
 * F1 cross-domain fixture (contract / sandbox — not Production LIVE):
 * Kompis request → scoped approval → website draft → preview → approved publish → proof → rollback.
 * Consumers: A2 (Kompis/approval), A4 (website), A3 (operational event intent — envelope only).
 */

import { prepareWebsitePageKompisAssist } from "./kompis-assist";
import {
  approveWebsitePagePublish,
  createWebsitePageDraft,
  prepareWebsitePagePreview,
  publishWebsitePageWithProofFixture,
  requestWebsitePagePublishApproval,
  rollbackWebsitePageFixture,
  WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
} from "./lifecycle";
import type {
  WebsitePageDocument,
  WebsitePageLifecycleRecord,
  WebsitePageStudioHandoff,
} from "./types";
import { WEBSITE_PAGE_STUDIO_SCHEMA_VERSION } from "./types";

export type F1FixtureStep =
  | "kompis_assist"
  | "draft"
  | "preview"
  | "request_approval"
  | "approve"
  | "publish_proof"
  | "rollback";

export type F1FixtureResult = {
  ok: boolean;
  environment: "contract_fixture";
  livePublicationArmed: false;
  claimedLive: false;
  steps: Array<{
    step: F1FixtureStep;
    ok: boolean;
    detail: string;
  }>;
  document: WebsitePageDocument | null;
  record: WebsitePageLifecycleRecord | null;
  handoff: WebsitePageStudioHandoff;
};

export function runWebsitePageStudioF1Fixture(input?: {
  organizationId?: string;
  actorId?: string;
}): F1FixtureResult {
  const organizationId = input?.organizationId ?? "org_fixture_a4";
  const actorId = input?.actorId ?? "user_owner_fixture";
  const steps: F1FixtureResult["steps"] = [];
  const handoff: WebsitePageStudioHandoff = {
    producer: "A4",
    consumers: ["A2", "A1", "A3", "A5"],
    schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
    tenantBinding:
      "organizationId on document + lifecycle; never from external payload",
    idempotency: "lifecycle.idempotencyKey required for publish/rollback fixtures",
    riskApproval:
      "maxAutonomousRiskLevel 0–1; publish requires explicit human confirmation",
    failureSemantics:
      "fail_closed; livePublicationArmed always false in V2 package",
    evidencePaths: [
      "lib/website-page-studio/f1-fixture.ts",
      "lib/website-page-studio/lifecycle.ts",
      "lib/website-page-studio/kompis-assist.ts",
      "lib/website-page-studio/cms-adapter.ts",
      "lib/website-page-studio/design-tokens.ts",
      "lib/website-page-studio/media.ts",
    ],
    dependencies: [
      "website.cms",
      "page.studio.sales_partner",
      "trust.action",
      "companion.runtime",
    ],
  };

  const assist = prepareWebsitePageKompisAssist({
    schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
    action: "draft_section",
    organizationId,
    pageId: "page_landing_f1",
    locale: "no",
    actorId,
    customerIntent: "Kompis hjelper deg med å komme i gang med landingssiden.",
    riskLevel: 1,
    entitlementGranted: true,
    embedRefs: {
      bookingPath: "/book",
      productPath: "/products/demo",
      checkoutPath: null,
    },
  });
  steps.push({
    step: "kompis_assist",
    ok: assist.ok,
    detail: assist.ok ? assist.messageKey : assist.reason,
  });
  if (!assist.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document: null,
      record: null,
      handoff,
    };
  }

  const draft = createWebsitePageDraft({
    pageId: "page_landing_f1",
    organizationId,
    kind: "landing",
    path: "/campaign/f1",
    defaultLocale: "no",
    locales: [
      {
        locale: "no",
        headline: "Velkommen",
        intro: assist.draftPatch?.intro ?? "",
        bodyText: "",
        ctaLabel: "Kom i gang",
        seo: {
          title: "Kampanje",
          metaDescription: "Landing",
          canonicalPath: "/campaign/f1",
          noindex: true,
        },
      },
    ],
    revision: 0,
  });
  steps.push({
    step: "draft",
    ok: draft.ok,
    detail: draft.ok ? "draft" : draft.errorCode,
  });
  if (!draft.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document: null,
      record: null,
      handoff,
    };
  }

  let document = draft.document;
  let record = draft.record;

  const preview = prepareWebsitePagePreview(document, record);
  steps.push({
    step: "preview",
    ok: preview.ok,
    detail: preview.ok ? String(preview.record.previewId) : preview.errorCode,
  });
  if (!preview.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document,
      record,
      handoff,
    };
  }
  document = preview.document;
  record = preview.record;

  const requested = requestWebsitePagePublishApproval(document, record, actorId);
  steps.push({
    step: "request_approval",
    ok: requested.ok,
    detail: requested.ok ? "awaiting_approval" : requested.errorCode,
  });
  if (!requested.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document,
      record,
      handoff,
    };
  }
  document = requested.document;
  record = requested.record;

  const approved = approveWebsitePagePublish(document, record, actorId, true);
  steps.push({
    step: "approve",
    ok: approved.ok,
    detail: approved.ok ? "approved" : approved.errorCode,
  });
  if (!approved.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document,
      record,
      handoff,
    };
  }
  document = approved.document;
  record = approved.record;

  const published = publishWebsitePageWithProofFixture(document, record, {
    idempotencyKey: "f1-publish-fixture-001",
    confirmation: true,
    fixtureProof: {
      dbChecksumMatch: true,
      acknowledgementOk: true,
      httpProofOk: true,
    },
  });
  steps.push({
    step: "publish_proof",
    ok:
      published.ok &&
      published.record.status === "publish_pending_proof" &&
      WEBSITE_PAGE_LIVE_PUBLICATION_ARMED === false,
    detail: published.ok
      ? `status=${published.record.status};armed=${WEBSITE_PAGE_LIVE_PUBLICATION_ARMED}`
      : published.errorCode,
  });
  if (!published.ok) {
    return {
      ok: false,
      environment: "contract_fixture",
      livePublicationArmed: false,
      claimedLive: false,
      steps,
      document,
      record,
      handoff,
    };
  }
  document = published.document;
  record = published.record;

  const rolled = rollbackWebsitePageFixture(document, record, {
    idempotencyKey: "f1-rollback-fixture-001",
    confirmation: true,
    targetVersionId: "ver_prior_fixture",
  });
  steps.push({
    step: "rollback",
    ok: rolled.ok && rolled.record.status === "rolled_back",
    detail: rolled.ok ? rolled.record.status : rolled.errorCode,
  });

  const ok = steps.every((s) => s.ok);
  return {
    ok,
    environment: "contract_fixture",
    livePublicationArmed: false,
    claimedLive: false,
    steps,
    document: rolled.ok ? rolled.document : document,
    record: rolled.ok ? rolled.record : record,
    handoff,
  };
}
