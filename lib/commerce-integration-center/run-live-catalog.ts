/**
 * Orchestrate vault credential bind → live Shopify/Woo catalog / health.
 * Server-only. Never invent credentials or present mock as live.
 * Does not import through client-reachable adapters (Turbopack boundary).
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "./live-oauth-vault-gate";
import {
  bindCicVaultLiveCredentials,
  type CicVaultCredentialBindFailure,
} from "./vault-live-credentials";
import {
  fetchShopifyLiveProducts,
  fetchShopifyShopCurrency,
  probeShopifyLiveHealth,
} from "./adapters/shopify-live";
import {
  fetchWooCommerceLiveProducts,
  probeWooCommerceLiveHealth,
} from "./adapters/woocommerce-live";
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
      error:
        | CicVaultCredentialBindFailure
        | "adapter_unavailable"
        | "live_fetch_failed";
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
      error:
        | CicVaultCredentialBindFailure
        | "adapter_unavailable"
        | "health_failed";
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

  if (opts.providerId !== "shopify" && opts.providerId !== "woocommerce") {
    return { ok: false, error: "adapter_unavailable" };
  }

  const bound = await bindCicVaultLiveCredentials({
    supabase: opts.supabase,
    connectionId: opts.connectionId,
    providerId: opts.providerId,
  });
  if (!bound.ok) return { ok: false, error: bound.error };

  try {
    let page: CicListProductsPage;
    if (bound.credentials.providerId === "shopify") {
      const currencyProbe = await fetchShopifyShopCurrency(bound.credentials);
      if (!currencyProbe.ok) {
        return { ok: false, error: "live_fetch_failed", detail: currencyProbe.detail };
      }
      const fetched = await fetchShopifyLiveProducts({
        credentials: bound.credentials,
        cursor: opts.cursor ?? null,
        currency: currencyProbe.currency,
      });
      if ("error" in fetched) {
        return { ok: false, error: "live_fetch_failed", detail: fetched.error };
      }
      page = fetched;
    } else {
      const health = await probeWooCommerceLiveHealth(bound.credentials);
      if (!health.ok) {
        return { ok: false, error: "live_fetch_failed", detail: health.detail };
      }
      const fetched = await fetchWooCommerceLiveProducts({
        credentials: bound.credentials,
        cursor: opts.cursor ?? null,
        currency: health.currency ?? "USD",
      });
      if ("error" in fetched) {
        return { ok: false, error: "live_fetch_failed", detail: fetched.error };
      }
      page = fetched;
    }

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

  if (opts.providerId !== "shopify" && opts.providerId !== "woocommerce") {
    return { ok: false, error: "adapter_unavailable" };
  }

  const bound = await bindCicVaultLiveCredentials({
    supabase: opts.supabase,
    connectionId: opts.connectionId,
    providerId: opts.providerId,
  });
  if (!bound.ok) return { ok: false, error: bound.error };

  try {
    const probe =
      bound.credentials.providerId === "shopify"
        ? await probeShopifyLiveHealth(bound.credentials)
        : await probeWooCommerceLiveHealth(bound.credentials);

    if (!probe.ok) {
      return {
        ok: false,
        error: "health_failed",
        detail: probe.detail,
        evidence: "live",
      };
    }
    return {
      ok: true,
      evidence: "live",
      detail: probe.detail,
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
