/**
 * Process-local draft locale / history store.
 * Durable DB persistence requires a separate owner YES + SQL candidate.
 * Does not create a competing SQL locale registry.
 */

import type { MetadataLocaleInput } from "./locale-registry";
import type { LanguageLifecycleStatus } from "./types";

export type LanguageCenterHistoryEvent = {
  id: string;
  at: string;
  actor: string;
  action:
    | "draft_locale_created"
    | "draft_locale_updated"
    | "mock_translation_batch"
    | "coverage_scanned"
    | "seo_readiness_checked";
  detail: string;
  localeId?: string;
  costMinor: number;
  currency: "USD";
};

export type DraftLocaleRecord = MetadataLocaleInput & {
  createdAt: string;
  updatedAt: string;
};

type StoreState = {
  drafts: Map<string, DraftLocaleRecord>;
  history: LanguageCenterHistoryEvent[];
};

const globalKey = "__aipify_language_center_draft_store__";

function state(): StoreState {
  const g = globalThis as typeof globalThis & { [globalKey]?: StoreState };
  if (!g[globalKey]) {
    g[globalKey] = { drafts: new Map(), history: [] };
  }
  return g[globalKey]!;
}

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function listDraftLocales(): DraftLocaleRecord[] {
  return [...state().drafts.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function upsertDraftLocale(
  input: MetadataLocaleInput,
  actor = "platform_admin",
): { ok: true; draft: DraftLocaleRecord } | { ok: false; error: string } {
  const id = input.id.trim().toLowerCase();
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(id)) {
    return { ok: false, error: "invalid_locale_id" };
  }
  if (!input.displayName.trim()) {
    return { ok: false, error: "display_name_required" };
  }

  const existing = state().drafts.get(id);
  const now = new Date().toISOString();
  const draft: DraftLocaleRecord = {
    ...input,
    id,
    status: (input.status ?? "draft") as LanguageLifecycleStatus,
    customerActive: input.customerActive ?? false,
    publicEnabled: input.publicEnabled ?? false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  state().drafts.set(id, draft);
  appendHistory({
    actor,
    action: existing ? "draft_locale_updated" : "draft_locale_created",
    detail: `${draft.displayName} (${draft.id}) · status ${draft.status}`,
    localeId: draft.id,
  });
  return { ok: true, draft };
}

export function appendHistory(input: {
  actor: string;
  action: LanguageCenterHistoryEvent["action"];
  detail: string;
  localeId?: string;
  costMinor?: number;
}): LanguageCenterHistoryEvent {
  const event: LanguageCenterHistoryEvent = {
    id: newId("hist"),
    at: new Date().toISOString(),
    actor: input.actor,
    action: input.action,
    detail: input.detail,
    localeId: input.localeId,
    costMinor: input.costMinor ?? 0,
    currency: "USD",
  };
  state().history.unshift(event);
  if (state().history.length > 200) state().history.length = 200;
  return event;
}

export function listHistory(limit = 50): LanguageCenterHistoryEvent[] {
  return state().history.slice(0, Math.max(1, Math.min(limit, 200)));
}
