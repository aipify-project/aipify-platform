/**
 * Server appearance adapter — fail-closed until writer gate + Core RPCs activated.
 * Never invents settings or reports save success while gated off.
 */

import { resolveWebsiteKompisAppearanceWriterGate, WEBSITE_KOMPIS_APPEARANCE_RPC } from "./activation-gate";
import {
  readWebsiteKompisAppearanceFailClosed,
  validateWebsiteKompisAppearanceDraft,
  writeWebsiteKompisAppearanceFailClosed,
} from "./fail-closed";
import type {
  WebsiteKompisAppearanceReadResult,
  WebsiteKompisAppearanceWriteResult,
} from "./types";

type AppearanceRpcClient = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

/**
 * Read path. While writer gate is off, returns fail-closed (no invented rows).
 * After activation YES, callers may pass a Supabase client to hit Core RPCs.
 */
export async function readWebsiteKompisAppearanceSettings(
  client?: AppearanceRpcClient,
): Promise<WebsiteKompisAppearanceReadResult> {
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  if (!gate.writerLive) {
    return readWebsiteKompisAppearanceFailClosed();
  }
  if (!client) {
    return { kind: "unavailable" };
  }
  const { data, error } = await client.rpc(WEBSITE_KOMPIS_APPEARANCE_RPC.read);
  if (error) {
    if (/permission|not authorized|unauthorized/i.test(error.message ?? "")) {
      return { kind: "unauthorized" };
    }
    return { kind: "writer_unavailable", reason: "not_activated" };
  }
  if (!data || typeof data !== "object") {
    return { kind: "unavailable" };
  }
  const row = data as Record<string, unknown>;
  if (row.ok === false) {
    if (row.error === "unauthorized") return { kind: "unauthorized" };
    return { kind: "unavailable" };
  }
  const accent = typeof row.accent_token === "string" ? row.accent_token : null;
  if (
    accent !== "companion_purple" &&
    accent !== "soft_indigo" &&
    accent !== "slate"
  ) {
    return { kind: "unavailable" };
  }
  return {
    kind: "available",
    settings: {
      organizationId: typeof row.organization_id === "string" ? row.organization_id : "",
      accentToken: accent,
      welcomeMessage: typeof row.welcome_message === "string" ? row.welcome_message : null,
      showBranding: row.show_branding === true,
      updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
    },
  };
}

export async function writeWebsiteKompisAppearanceSettings(
  draft: {
    accentToken: string;
    welcomeMessage: string | null | undefined;
    showBranding: boolean;
    idempotencyKey: string;
  },
  client?: AppearanceRpcClient,
): Promise<WebsiteKompisAppearanceWriteResult> {
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  if (!gate.writerLive) {
    return writeWebsiteKompisAppearanceFailClosed(draft);
  }
  const valid = validateWebsiteKompisAppearanceDraft(draft);
  if (!valid.ok) {
    return { ok: false, reason: "validation_failed", messageKey: valid.messageKey };
  }
  if (!client) {
    return { ok: false, reason: "unavailable", messageKey: "unavailable" };
  }
  if (!draft.idempotencyKey || draft.idempotencyKey.trim().length < 8) {
    return { ok: false, reason: "validation_failed", messageKey: "idempotencyRequired" };
  }
  const { data, error } = await client.rpc(WEBSITE_KOMPIS_APPEARANCE_RPC.write, {
    p_accent_token: draft.accentToken,
    p_welcome_message: draft.welcomeMessage ?? null,
    p_show_branding: draft.showBranding,
    p_idempotency_key: draft.idempotencyKey.trim(),
  });
  if (error) {
    if (/permission|not authorized|unauthorized/i.test(error.message ?? "")) {
      return { ok: false, reason: "unauthorized", messageKey: "unauthorized" };
    }
    return { ok: false, reason: "writer_unavailable", messageKey: "writerUnavailable" };
  }
  if (!data || typeof data !== "object" || (data as { ok?: unknown }).ok !== true) {
    return { ok: false, reason: "unavailable", messageKey: "unavailable" };
  }
  const row = data as Record<string, unknown>;
  const accent = typeof row.accent_token === "string" ? row.accent_token : null;
  if (
    accent !== "companion_purple" &&
    accent !== "soft_indigo" &&
    accent !== "slate"
  ) {
    return { ok: false, reason: "unavailable", messageKey: "unavailable" };
  }
  return {
    ok: true,
    settings: {
      organizationId: typeof row.organization_id === "string" ? row.organization_id : "",
      accentToken: accent,
      welcomeMessage: typeof row.welcome_message === "string" ? row.welcome_message : null,
      showBranding: row.show_branding === true,
      updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
    },
  };
}
