/**
 * Platform Email Studio operator draft store.
 * Prefer Core email_studio_template_versions via platform company;
 * fall back to honest session-only store — never fake "saved/published".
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

export const PLATFORM_EMAIL_STUDIO_DRAFT_STORE_VERSION = "1.0.0" as const;

export type PlatformDraftPersistenceMode = "core" | "session_only";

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
  reason: "platform_company_unavailable";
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
    return { ok: false, reason: "platform_company_unavailable" };
  }
}

export async function loadPlatformEmailStudioDraft(input: {
  userId: string;
  templateKey: string;
  locale: string;
}): Promise<{
  ok: true;
  mode: PlatformDraftPersistenceMode;
  draft: EmailStudioDraft | null;
  history: EmailStudioStoredVersion[];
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
        draft: loaded.value ? storedVersionToDraft(loaded.value) : null,
        history: history.ok ? history.value : [],
      };
    }
  }

  const key = sessionKey(input.userId, input.templateKey, input.locale);
  const row = sessionStore.get(key);
  return {
    ok: true,
    mode: "session_only",
    draft: row?.draft ?? null,
    history: [],
  };
}

export async function savePlatformEmailStudioDraft(input: {
  userId: string;
  draft: EmailStudioDraft;
  expectedRevision?: string | null;
}): Promise<{
  ok: true;
  mode: PlatformDraftPersistenceMode;
  draft: EmailStudioDraft;
  revision: string | null;
} | {
  ok: false;
  reason: string;
  message?: string;
}> {
  if (EMAIL_STUDIO_TEST_SEND_ACTIVATED || SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED) {
    return { ok: false, reason: "send_unexpectedly_armed" };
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
        draft: storedVersionToDraft(saved.value),
        revision: saved.value.revision,
      };
    }
    // unknown_template / footer / conflict → surface; Core unavailable → session fallback
    if (
      saved.reason !== "core_unavailable" &&
      saved.reason !== "persistence_closed"
    ) {
      // Still allow session fallback for templates outside Sales Partner library.
      if (saved.reason !== "unknown_template") {
        return { ok: false, reason: saved.reason, message: saved.message };
      }
    }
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
    draft: next,
    revision: next.revision,
  };
}

export function previewPlatformEmailStudioDraft(draft: EmailStudioDraft) {
  return previewEmailStudioDraft({
    draft,
    companyName: "Aipify Group AS",
    companyFallback: "Aipify Group AS",
  });
}
