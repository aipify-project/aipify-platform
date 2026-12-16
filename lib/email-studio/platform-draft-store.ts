/**
 * Platform Email Studio operator draft store (V7).
 * Prefer Core email_studio_template_versions via platform company.
 * Honest session_only until Core relation + platform company exist —
 * never present session content as persisted or published.
 */

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  getEmailStudioWorkingVersion,
  listEmailStudioVersionHistory,
  saveEmailStudioDraft,
  storedVersionToDraft,
  type EmailStudioStoredVersion,
} from "./persistence";
import type { EmailStudioDraft } from "./types";
import { previewEmailStudioDraft } from "./preview";
import { EMAIL_STUDIO_TEST_SEND_ACTIVATED } from "./types";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

export const PLATFORM_EMAIL_STUDIO_DRAFT_STORE_VERSION = "1.1.0" as const;

export type PlatformDraftPersistenceMode = "core" | "session_only";

export type PlatformDraftBlocker =
  | "none"
  | "platform_company_unavailable"
  | "core_relation_missing"
  | "persistence_closed"
  | "unknown_template"
  | "service_role_unavailable";

type SessionEntry = {
  userId: string;
  draft: EmailStudioDraft;
  updatedAt: string;
};

const sessionStore = new Map<string, SessionEntry>();

function sessionKey(userId: string, templateKey: string, locale: string): string {
  return `${userId}::${templateKey}::${locale}`;
}

export async function resolvePlatformEmailStudioOrganizationId(): Promise<{
  ok: true;
  organizationId: string;
} | {
  ok: false;
  reason: "platform_company_unavailable" | "service_role_unavailable";
}> {
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("companies")
      .select("id")
      .eq("is_platform", true)
      .limit(1)
      .maybeSingle();
    if (error || !data?.id) {
      return { ok: false, reason: "platform_company_unavailable" };
    }
    return { ok: true, organizationId: String(data.id) };
  } catch {
    return { ok: false, reason: "service_role_unavailable" };
  }
}

function mapPersistenceFailure(reason: string): PlatformDraftBlocker {
  if (reason === "core_unavailable") return "core_relation_missing";
  if (reason === "persistence_closed") return "persistence_closed";
  if (reason === "unknown_template") return "unknown_template";
  return "core_relation_missing";
}

export async function diagnosePlatformEmailStudioPersistence(): Promise<{
  platformCompanyResolved: boolean;
  organizationId: string | null;
  blocker: PlatformDraftBlocker;
  durableSavePossible: boolean;
  publishedClaimForbidden: true;
}> {
  const org = await resolvePlatformEmailStudioOrganizationId();
  if (!org.ok) {
    return {
      platformCompanyResolved: false,
      organizationId: null,
      blocker: org.reason,
      durableSavePossible: false,
      publishedClaimForbidden: true,
    };
  }
  const probe = await getEmailStudioWorkingVersion({
    organizationId: org.organizationId,
    templateKey: "__probe_nonexistent__",
    locale: "en",
  });
  if (!probe.ok) {
    return {
      platformCompanyResolved: true,
      organizationId: org.organizationId,
      blocker: mapPersistenceFailure(probe.reason),
      durableSavePossible: false,
      publishedClaimForbidden: true,
    };
  }
  return {
    platformCompanyResolved: true,
    organizationId: org.organizationId,
    blocker: "none",
    durableSavePossible: true,
    publishedClaimForbidden: true,
  };
}

export async function loadPlatformEmailStudioDraft(input: {
  userId: string;
  templateKey: string;
  locale: string;
}): Promise<{
  ok: true;
  mode: PlatformDraftPersistenceMode;
  blocker: PlatformDraftBlocker;
  draft: EmailStudioDraft | null;
  history: EmailStudioStoredVersion[];
  published: false;
}> {
  const org = await resolvePlatformEmailStudioOrganizationId();
  if (org.ok) {
    const loaded = await getEmailStudioWorkingVersion({
      organizationId: org.organizationId,
      templateKey: input.templateKey,
      locale: input.locale,
    });
    if (loaded.ok) {
      const history = await listEmailStudioVersionHistory({
        organizationId: org.organizationId,
        templateKey: input.templateKey,
        locale: input.locale,
        limit: 20,
      });
      return {
        ok: true,
        mode: "core",
        blocker: "none",
        draft: loaded.value ? storedVersionToDraft(loaded.value) : null,
        history: history.ok ? history.value : [],
        published: false,
      };
    }
    const blocker = mapPersistenceFailure(loaded.reason);
    const key = sessionKey(input.userId, input.templateKey, input.locale);
    return {
      ok: true,
      mode: "session_only",
      blocker,
      draft: sessionStore.get(key)?.draft ?? null,
      history: [],
      published: false,
    };
  }

  const key = sessionKey(input.userId, input.templateKey, input.locale);
  return {
    ok: true,
    mode: "session_only",
    blocker: org.reason,
    draft: sessionStore.get(key)?.draft ?? null,
    history: [],
    published: false,
  };
}

export async function savePlatformEmailStudioDraft(input: {
  userId: string;
  draft: EmailStudioDraft;
  expectedRevision?: string | null;
}): Promise<{
  ok: true;
  mode: PlatformDraftPersistenceMode;
  blocker: PlatformDraftBlocker;
  draft: EmailStudioDraft;
  revision: string | null;
  published: false;
} | {
  ok: false;
  reason: string;
  blocker: PlatformDraftBlocker;
  message?: string;
  published: false;
}> {
  if (EMAIL_STUDIO_TEST_SEND_ACTIVATED || SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED) {
    return {
      ok: false,
      reason: "send_unexpectedly_armed",
      blocker: "none",
      published: false,
    };
  }

  const org = await resolvePlatformEmailStudioOrganizationId();
  if (org.ok) {
    const saved = await saveEmailStudioDraft({
      organizationId: org.organizationId,
      userId: input.userId,
      draft: input.draft,
      expectedRevision: input.expectedRevision,
    });
    if (saved.ok) {
      return {
        ok: true,
        mode: "core",
        blocker: "none",
        draft: storedVersionToDraft(saved.value),
        revision: saved.value.revision,
        published: false,
      };
    }
    if (
      saved.reason !== "core_unavailable" &&
      saved.reason !== "persistence_closed" &&
      saved.reason !== "unknown_template"
    ) {
      return {
        ok: false,
        reason: saved.reason,
        blocker: mapPersistenceFailure(saved.reason),
        message: saved.message,
        published: false,
      };
    }
    // Fall through to session_only with explicit blocker.
    const blocker = mapPersistenceFailure(saved.reason);
    const next: EmailStudioDraft = {
      ...input.draft,
      versionStatus: "draft",
      revision: input.draft.revision ?? `session-${Date.now()}`,
    };
    sessionStore.set(sessionKey(input.userId, next.templateKey, next.locale), {
      userId: input.userId,
      draft: next,
      updatedAt: new Date().toISOString(),
    });
    return {
      ok: true,
      mode: "session_only",
      blocker,
      draft: next,
      revision: next.revision,
      published: false,
    };
  }

  const next: EmailStudioDraft = {
    ...input.draft,
    versionStatus: "draft",
    revision: input.draft.revision ?? `session-${Date.now()}`,
  };
  sessionStore.set(sessionKey(input.userId, next.templateKey, next.locale), {
    userId: input.userId,
    draft: next,
    updatedAt: new Date().toISOString(),
  });
  return {
    ok: true,
    mode: "session_only",
    blocker: org.reason,
    draft: next,
    revision: next.revision,
    published: false,
  };
}

export function previewPlatformEmailStudioDraft(draft: EmailStudioDraft) {
  return previewEmailStudioDraft({
    draft,
    companyName: "Aipify Group AS",
    companyFallback: "Aipify Group AS",
  });
}
