/**
 * Page Studio → Website CMS publish / rollback orchestration.
 * Candidate + preview preparation is allowed for entitled tenants.
 * LIVE publish/rollback RPCs stay YES-gated via livePublicationArmed=false
 * until an explicit owner YES arms Production publishing.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildWebsiteCandidateFromDrafts,
  type BuildCandidateResult,
} from "@/lib/website-cms/candidate";
import {
  createWebsitePublishIdempotencyKey,
  createWebsiteRollbackIdempotencyKey,
  publishWebsiteCandidate,
} from "@/lib/website-cms/publish";
import { rollbackWebsiteVersion } from "@/lib/website-cms/rollback";
import { WEBSITE_PAGE_LIVE_PUBLICATION_ARMED } from "./lifecycle";

export type PageStudioCandidatePrepareResult =
  | {
      ok: true;
      candidateId: string;
      versionNumber: number;
      contentChecksum: string;
      manifestChecksum: string;
      livePublicationArmed: false;
      nextStep: "preview_then_approval";
    }
  | { ok: false; errorCode: string };

export async function preparePageStudioPublishCandidate(input: {
  supabase: SupabaseClient;
  draftIds: string[];
  locales: string[];
  expectedDraftVersions?: Record<string, number>;
  internalReason: string;
  idempotencyKey?: string;
}): Promise<PageStudioCandidatePrepareResult> {
  if (!input.internalReason.trim()) {
    return { ok: false, errorCode: "invalid_internal_reason" };
  }
  const result: BuildCandidateResult = await buildWebsiteCandidateFromDrafts(
    input.supabase,
    {
      draftIds: input.draftIds,
      locales: input.locales,
      expectedDraftVersions: input.expectedDraftVersions,
      internalReason: input.internalReason.trim(),
      idempotencyKey:
        input.idempotencyKey?.trim() || createWebsitePublishIdempotencyKey(),
    },
  );
  if (!result.ok) {
    return { ok: false, errorCode: result.errorCode };
  }
  return {
    ok: true,
    candidateId: result.candidateId,
    versionNumber: result.versionNumber,
    contentChecksum: result.contentChecksum,
    manifestChecksum: result.manifestChecksum,
    livePublicationArmed: false,
    nextStep: "preview_then_approval",
  };
}

export type PageStudioLiveGateResult =
  | {
      ok: true;
      livePublicationArmed: true;
      operation: "publish" | "rollback";
      result: Record<string, unknown>;
    }
  | {
      ok: false;
      errorCode: string;
      livePublicationArmed: false;
      /** Present when workflow is complete up to the YES gate. */
      prepared?: {
        candidateId?: string;
        targetVersionId?: string;
        confirmationRequired: true;
        ownerYesRequired: true;
      };
    };

/**
 * Execute LIVE publish only when the package is armed.
 * With livePublicationArmed=false this returns yes_gated and never calls the RPC.
 */
export async function executePageStudioLivePublish(input: {
  supabase: SupabaseClient;
  candidateId: string;
  expectedCurrentVersionId?: string | null;
  internalReason: string;
  confirmation: boolean;
  idempotencyKey?: string;
  /** Explicit owner YES arm for Production — separate from customer confirmation. */
  ownerYesArmed?: boolean;
}): Promise<PageStudioLiveGateResult> {
  if (!input.confirmation) {
    return {
      ok: false,
      errorCode: "confirmation_required",
      livePublicationArmed: false,
    };
  }
  if (!input.internalReason.trim()) {
    return {
      ok: false,
      errorCode: "invalid_internal_reason",
      livePublicationArmed: false,
    };
  }
  if (!WEBSITE_PAGE_LIVE_PUBLICATION_ARMED && input.ownerYesArmed !== true) {
    return {
      ok: false,
      errorCode: "live_publication_yes_gated",
      livePublicationArmed: false,
      prepared: {
        candidateId: input.candidateId,
        confirmationRequired: true,
        ownerYesRequired: true,
      },
    };
  }

  const published = await publishWebsiteCandidate(input.supabase, {
    candidateId: input.candidateId,
    expectedCurrentVersionId: input.expectedCurrentVersionId ?? null,
    internalReason: input.internalReason.trim(),
    confirmation: true,
    idempotencyKey:
      input.idempotencyKey?.trim() || createWebsitePublishIdempotencyKey(),
  });
  if (!published.ok) {
    return {
      ok: false,
      errorCode: published.errorCode,
      livePublicationArmed: false,
    };
  }
  return {
    ok: true,
    livePublicationArmed: true,
    operation: "publish",
    result: { ...published },
  };
}

/**
 * Execute LIVE rollback only when armed / owner YES present.
 */
export async function executePageStudioLiveRollback(input: {
  supabase: SupabaseClient;
  targetVersionId: string;
  expectedCurrentVersionId?: string | null;
  internalReason: string;
  confirmation: boolean;
  idempotencyKey?: string;
  ownerYesArmed?: boolean;
}): Promise<PageStudioLiveGateResult> {
  if (!input.confirmation) {
    return {
      ok: false,
      errorCode: "confirmation_required",
      livePublicationArmed: false,
    };
  }
  if (!input.internalReason.trim()) {
    return {
      ok: false,
      errorCode: "invalid_internal_reason",
      livePublicationArmed: false,
    };
  }
  if (!input.targetVersionId.trim()) {
    return {
      ok: false,
      errorCode: "target_version_required",
      livePublicationArmed: false,
    };
  }
  if (!WEBSITE_PAGE_LIVE_PUBLICATION_ARMED && input.ownerYesArmed !== true) {
    return {
      ok: false,
      errorCode: "live_publication_yes_gated",
      livePublicationArmed: false,
      prepared: {
        targetVersionId: input.targetVersionId,
        confirmationRequired: true,
        ownerYesRequired: true,
      },
    };
  }

  const rolled = await rollbackWebsiteVersion(input.supabase, {
    targetVersionId: input.targetVersionId,
    expectedCurrentVersionId: input.expectedCurrentVersionId ?? null,
    internalReason: input.internalReason.trim(),
    confirmation: true,
    idempotencyKey:
      input.idempotencyKey?.trim() || createWebsiteRollbackIdempotencyKey(),
  });
  if (!rolled.ok) {
    return {
      ok: false,
      errorCode: rolled.errorCode,
      livePublicationArmed: false,
    };
  }
  return {
    ok: true,
    livePublicationArmed: true,
    operation: "rollback",
    result: { ...rolled },
  };
}
