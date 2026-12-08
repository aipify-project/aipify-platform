/**
 * Orchestrate vault credential bind → live adapter listProducts / health.
 * Server-only. Never invent credentials or present mock as live.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCicAdapter } from "./adapters";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "./live-oauth-vault-gate";
import {
  bindCicVaultLiveCredentials,
  type CicVaultCredentialBindFailure,
} from "./vault-live-credentials";
import type { CicListProductsPage } from "./adapters/types";
import type { CicProviderId } from "./types";

export type CicLiveCatalogResult =
  | {
      ok: true;
      page: CicListProductsPage;
      connectionId: string;
    }
  | {
      ok: false;
      error: CicVaultCredentialBindFailure | "adapter_unavailable" | "live_fetch_failed";
      detail?: string;
    };

export type CicLiveHealthResult =
  | {
      ok: true;
      evidence: "live";
      detail: string;
      connectionId: string;
    }
  | {
      ok: false;
      error: CicVaultCredentialBindFailure | "adapter_unavailable" | "health_failed";
      detail?: string;
      evidence?: "live";
    };

export async function runCicLiveCatalog(opts: {
  supabase: SupabaseClient;
  providerId: CicProviderId;
  connectionId: string;
  cursor?: string | null;
}): Promise<CicLiveCatalogResult> {
  if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
    return { ok: false, error: "live_oauth_not_activated" };
  }

  const adapter = getCicAdapter(opts.providerId);
  if (!adapter) return { ok: false, error: "adapter_unavailable" };

  const bound = await bindCicVaultLiveCredentials({
    supabase: opts.supabase,
    connectionId: opts.connectionId,
    providerId: opts.providerId,
  });
  if (!bound.ok) return { ok: false, error: bound.error };

  try {
    const page = await adapter.listProducts({
      cursor: opts.cursor ?? null,
      mode: "live",
      credentials: bound.credentials,
    });
    if (page.evidence !== "live") {
      return {
        ok: false,
        error: "live_fetch_failed",
        detail: "adapter_returned_non_live_evidence",
      };
    }
    return { ok: true, page, connectionId: bound.connectionId };
  } catch (err) {
    return {
      ok: false,
      error: "live_fetch_failed",
      detail: err instanceof Error ? err.message : "live_fetch_failed",
    };
  }
}

export async function runCicLiveHealth(opts: {
  supabase: SupabaseClient;
  providerId: CicProviderId;
  connectionId: string;
}): Promise<CicLiveHealthResult> {
  if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
    return { ok: false, error: "live_oauth_not_activated" };
  }

  const adapter = getCicAdapter(opts.providerId);
  if (!adapter) return { ok: false, error: "adapter_unavailable" };

  const bound = await bindCicVaultLiveCredentials({
    supabase: opts.supabase,
    connectionId: opts.connectionId,
    providerId: opts.providerId,
  });
  if (!bound.ok) return { ok: false, error: bound.error };

  try {
    const health = await adapter.health({
      mode: "live",
      credentials: bound.credentials,
    });
    if (!health.ok || health.evidence !== "live") {
      return {
        ok: false,
        error: "health_failed",
        detail: health.detail,
        evidence: "live",
      };
    }
    return {
      ok: true,
      evidence: "live",
      detail: health.detail,
      connectionId: bound.connectionId,
    };
  } catch (err) {
    return {
      ok: false,
      error: "health_failed",
      detail: err instanceof Error ? err.message : "health_failed",
      evidence: "live",
    };
  }
}
