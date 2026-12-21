/**
 * Platform Email Studio workspace — functional draft/preview/Kompis/approval.
 * Reuses Sales Partner originals + Email Studio Core. Never sends.
 */

import { COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX } from "./commercial-readiness-event-matrix";
import {
  buildEmailStudioKompisSuggestion,
  type EmailStudioKompisAction,
} from "./kompis-assist";
import { previewEmailStudioDraft } from "./preview";
import { createEmailStudioDraftFromTemplate } from "./sections";
import { compareEmailStudioDrafts } from "./version-compare";
import {
  EMAIL_STUDIO_TEST_SEND_ACTIVATED,
  type EmailStudioDraft,
  type EmailStudioPreviewMode,
} from "./types";
import { planEmailStudioLocale } from "@/lib/global-language-center/email-studio-locale";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";
import { CORE_LOCALES, EXTENDED_LOCALES, type Locale } from "@/lib/i18n/config";

const STUDIO_LOCALE_TAG_FORMAT =
  /^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$/i;

export const PLATFORM_EMAIL_STUDIO_WORKSPACE_VERSION = "1.0.0" as const;

export const EMAIL_STUDIO_APPROVAL_STATES = [
  "original",
  "draft",
  "reviewed",
  "approved_inactive",
  "active",
] as const;

export type EmailStudioApprovalState = (typeof EMAIL_STUDIO_APPROVAL_STATES)[number];

export type PlatformEmailStudioLibraryItem = {
  eventId: string;
  templateKey: string;
  briefLabel: string;
  templateStatus: string;
  sendGate: string;
  editable: true;
};

export type PlatformEmailStudioSession = {
  libraryItem: PlatformEmailStudioLibraryItem;
  locale: string;
  original: EmailStudioDraft;
  working: EmailStudioDraft;
  approvalState: EmailStudioApprovalState;
  kompisApplied: boolean;
  previewMode: EmailStudioPreviewMode;
  sendArmed: false;
  localePlan: ReturnType<typeof planEmailStudioLocale>;
};

export function listPlatformEmailStudioLibrary(): readonly PlatformEmailStudioLibraryItem[] {
  return COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX.filter(
    (row): row is typeof row & { templateKey: string } => Boolean(row.templateKey),
  ).map((row) => ({
    eventId: row.eventId,
    templateKey: row.templateKey,
    briefLabel: row.briefLabel,
    templateStatus: row.templateStatus,
    sendGate: row.sendGate,
    editable: true as const,
  }));
}

export function supportedEmailStudioLocales(): readonly Locale[] {
  return [...CORE_LOCALES, ...EXTENDED_LOCALES] as Locale[];
}

function resolvePlatformEmailStudioLocale(requested?: string): string {
  const tag = (requested ?? "").trim().toLowerCase();
  if (!tag) return "en";
  if (STUDIO_LOCALE_TAG_FORMAT.test(tag)) return tag;
  return "en";
}

export function openPlatformEmailStudioSession(input: {
  templateKey: string;
  locale?: string;
}): PlatformEmailStudioSession | { ok: false; reason: "unknown_template" } {
  const item = listPlatformEmailStudioLibrary().find((r) => r.templateKey === input.templateKey);
  if (!item) return { ok: false, reason: "unknown_template" };

  const locale = resolvePlatformEmailStudioLocale(input.locale);

  const original = createEmailStudioDraftFromTemplate(
    item.templateKey,
    locale,
    "ORGANIZATION",
  );
  if (!original) return { ok: false, reason: "unknown_template" };

  const working: EmailStudioDraft = {
    ...original,
    versionStatus: "draft",
    sections: original.sections.map((s) => ({ ...s, content: { ...s.content } })),
  };

  return {
    libraryItem: item,
    locale,
    original,
    working,
    approvalState: "draft",
    kompisApplied: false,
    previewMode: "desktop",
    sendArmed: false,
    localePlan: planEmailStudioLocale({
      recipientPreferredLocale: locale,
      organizationDefaultLocale: locale,
      senderUiLocale: "en",
    }),
  };
}

export function applyKompisToPlatformSession(
  session: PlatformEmailStudioSession,
  input: {
    action: EmailStudioKompisAction;
    field: "subject" | "body" | "heading" | "signature";
    targetLocale?: string;
  },
): PlatformEmailStudioSession {
  const text = session.working[input.field] ?? "";
  const suggestion = buildEmailStudioKompisSuggestion({
    action: input.action,
    field: input.field,
    text,
    targetLocale: input.targetLocale ?? session.locale,
  });
  return {
    ...session,
    working: {
      ...session.working,
      [input.field]: suggestion.suggested,
      versionStatus: "draft",
    },
    approvalState: "draft",
    kompisApplied: true,
  };
}

export function advancePlatformEmailStudioApproval(
  session: PlatformEmailStudioSession,
  next: Exclude<EmailStudioApprovalState, "original" | "active">,
):
  | { ok: true; session: PlatformEmailStudioSession }
  | { ok: false; reason: "send_not_allowed" | "invalid_transition" } {
  if (next === "approved_inactive") {
    if (session.approvalState !== "reviewed" && session.approvalState !== "draft") {
      return { ok: false, reason: "invalid_transition" };
    }
  }
  if (next === "reviewed" && session.approvalState === "original") {
    return { ok: false, reason: "invalid_transition" };
  }
  // Never promote to active send from Platform workspace without transport YES.
  if (
    EMAIL_STUDIO_TEST_SEND_ACTIVATED ||
    SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED
  ) {
    /* still block active send path in this workspace */
  }
  return {
    ok: true,
    session: {
      ...session,
      approvalState: next,
      working: {
        ...session.working,
        versionStatus: next === "approved_inactive" ? "active" : "draft",
      },
      sendArmed: false,
    },
  };
}

export function resetPlatformEmailStudioToOriginal(
  session: PlatformEmailStudioSession,
): PlatformEmailStudioSession {
  return {
    ...session,
    working: {
      ...session.original,
      versionStatus: "original",
      sections: session.original.sections.map((s) => ({
        ...s,
        content: { ...s.content },
      })),
    },
    approvalState: "original",
    kompisApplied: false,
    sendArmed: false,
  };
}

export function previewPlatformEmailStudioSession(session: PlatformEmailStudioSession) {
  const rendered = previewEmailStudioDraft({
    draft: session.working,
    companyFallback: "ORGANIZATION",
    programFallback: "PROGRAM",
  });
  const diff = compareEmailStudioDrafts(session.original, session.working);
  const meta = {
    diff,
    previewMode: session.previewMode,
    approvalState: session.approvalState,
    sendArmed: false as const,
    transportDisarmed: true as const,
  };
  if (!rendered.ok) {
    return { ok: false as const, reason: rendered.reason, footerLocked: rendered.footerLocked, ...meta };
  }
  return {
    ok: true as const,
    html: rendered.html,
    plainText: rendered.plainText,
    subject: rendered.subject,
    footerLocked: rendered.footerLocked,
    ...meta,
  };
}

export function assertPlatformEmailStudioSendDisarmed(
  session: PlatformEmailStudioSession,
): boolean {
  return session.sendArmed === false && SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED === false;
}

/** In-session version history for Platform workspace (original + working revisions). */
export type PlatformEmailStudioHistoryEntry = {
  label: "original" | "working" | "approved_inactive";
  subject: string;
  revision: string | null;
  approvalState: EmailStudioApprovalState;
};

export function listPlatformEmailStudioHistory(
  session: PlatformEmailStudioSession,
): readonly PlatformEmailStudioHistoryEntry[] {
  return [
    {
      label: "original",
      subject: session.original.subject,
      revision: session.original.revision,
      approvalState: "original",
    },
    {
      label: "working",
      subject: session.working.subject,
      revision: session.working.revision,
      approvalState: session.approvalState,
    },
  ];
}

/** Update a visible non-locked section content field. */
export function updatePlatformEmailStudioSection(
  session: PlatformEmailStudioSession,
  sectionId: string,
  contentPatch: Record<string, string>,
): PlatformEmailStudioSession {
  const sections = session.working.sections.map((s) => {
    if (s.id !== sectionId || s.locked) return s;
    return { ...s, content: { ...s.content, ...contentPatch } };
  });
  return {
    ...session,
    working: { ...session.working, sections, versionStatus: "draft" },
    approvalState: "draft",
  };
}
