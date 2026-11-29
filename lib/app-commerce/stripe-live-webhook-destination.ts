/**
 * Ensure Stripe LIVE webhook destination for APP commerce fulfillment.
 * Uses Production STRIPE_SECRET_KEY in-process — never logs secrets.
 */
import {
  classifyStripeApiFailure,
  isStripeSecretLiveMode,
  isStripeSecretTestMode,
} from "./checkout-policy";

const STRIPE_API = "https://api.stripe.com/v1";

export const AIPIFY_STRIPE_LIVE_WEBHOOK_URL = "https://app.aipify.ai/api/webhooks/stripe" as const;

export const AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "invoice.payment_succeeded",
  "invoice.paid",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

export type StripeWebhookEndpointSummary = {
  id: string;
  url: string;
  status: string;
  enabledEvents: string[];
  livemode: boolean;
  apiVersion: string | null;
};

export type EnsureLiveWebhookDestinationResult =
  | {
      ok: true;
      action: "created" | "updated" | "unchanged";
      endpoint: StripeWebhookEndpointSummary;
      /** Present only when Stripe returns a new signing secret (create). Never logged. */
      signingSecret: string | null;
      otherLiveEndpoints: Array<{ id: string; url: string; status: string }>;
    }
  | {
      ok: false;
      reason:
        | "secret_missing"
        | "secret_not_live_mode"
        | "permission_denied"
        | "stripe_error";
      message: string;
      missingPermission: string | null;
    };

type StripeWebhookEndpoint = {
  id?: string;
  url?: string;
  status?: string;
  enabled_events?: string[] | string;
  livemode?: boolean;
  api_version?: string | null;
  secret?: string;
  error?: { message?: string; code?: string };
};

function liveSecret():
  | { ok: true; secret: string }
  | { ok: false; reason: "secret_missing" | "secret_not_live_mode" } {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return { ok: false, reason: "secret_missing" };
  if (!isStripeSecretLiveMode(secret) || isStripeSecretTestMode(secret)) {
    return { ok: false, reason: "secret_not_live_mode" };
  }
  return { ok: true, secret };
}

async function stripeForm<T>(
  secret: string,
  method: "GET" | "POST",
  path: string,
  body?: Record<string, string>
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secret}`,
      ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: body ? new URLSearchParams(body).toString() : undefined,
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

function summarize(endpoint: StripeWebhookEndpoint): StripeWebhookEndpointSummary {
  const events = Array.isArray(endpoint.enabled_events)
    ? endpoint.enabled_events.map(String)
    : endpoint.enabled_events === "*"
      ? ["*"]
      : [];
  return {
    id: String(endpoint.id ?? ""),
    url: String(endpoint.url ?? ""),
    status: String(endpoint.status ?? "unknown"),
    enabledEvents: events,
    livemode: endpoint.livemode === true,
    apiVersion: typeof endpoint.api_version === "string" ? endpoint.api_version : null,
  };
}

function eventsCoverRequired(enabled: string[]): boolean {
  if (enabled.includes("*")) return true;
  const set = new Set(enabled);
  return AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS.every((e) => set.has(e));
}

/**
 * Create or update the LIVE webhook endpoint for app.aipify.ai.
 * Prefer updating an existing matching URL so the existing whsec can remain valid.
 */
export async function ensureAipifyStripeLiveWebhookDestination(): Promise<EnsureLiveWebhookDestinationResult> {
  const secretGate = liveSecret();
  if (!secretGate.ok) {
    return {
      ok: false,
      reason: secretGate.reason,
      message:
        secretGate.reason === "secret_missing"
          ? "STRIPE_SECRET_KEY missing"
          : "STRIPE_SECRET_KEY is not LIVE mode",
      missingPermission: null,
    };
  }
  const secret = secretGate.secret;

  const listed = await stripeForm<{ data?: StripeWebhookEndpoint[]; error?: { message?: string } }>(
    secret,
    "GET",
    "/webhook_endpoints?limit=100"
  );
  if (listed.status >= 400) {
    const classified = classifyStripeApiFailure({
      status: listed.status,
      message: listed.data.error?.message ?? "list_webhook_endpoints_failed",
    });
    return {
      ok: false,
      reason: classified.kind === "permission_denied" ? "permission_denied" : "stripe_error",
      message: classified.message,
      missingPermission: classified.kind === "permission_denied" ? classified.missingPermission : null,
    };
  }

  const endpoints = Array.isArray(listed.data.data) ? listed.data.data : [];
  const live = endpoints.filter((e) => e.livemode === true || String(e.url ?? "").includes("aipify"));
  const match = live.find((e) => String(e.url ?? "").replace(/\/$/, "") === AIPIFY_STRIPE_LIVE_WEBHOOK_URL);
  const others = live
    .filter((e) => e.id && e.id !== match?.id)
    .map((e) => ({
      id: String(e.id),
      url: String(e.url ?? ""),
      status: String(e.status ?? "unknown"),
    }));

  if (match?.id) {
    const summary = summarize(match);
    if (summary.status === "enabled" && eventsCoverRequired(summary.enabledEvents)) {
      return {
        ok: true,
        action: "unchanged",
        endpoint: summary,
        signingSecret: null,
        otherLiveEndpoints: others,
      };
    }

    const body: Record<string, string> = {
      url: AIPIFY_STRIPE_LIVE_WEBHOOK_URL,
      disabled: "false",
    };
    AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS.forEach((event, index) => {
      body[`enabled_events[${index}]`] = event;
    });

    const updated = await stripeForm<StripeWebhookEndpoint>(
      secret,
      "POST",
      `/webhook_endpoints/${match.id}`,
      body
    );
    if (updated.status >= 400) {
      const classified = classifyStripeApiFailure({
        status: updated.status,
        message: updated.data.error?.message ?? "update_webhook_endpoint_failed",
      });
      return {
        ok: false,
        reason: classified.kind === "permission_denied" ? "permission_denied" : "stripe_error",
        message: classified.message,
        missingPermission: classified.kind === "permission_denied" ? classified.missingPermission : null,
      };
    }
    return {
      ok: true,
      action: "updated",
      endpoint: summarize(updated.data),
      signingSecret: null,
      otherLiveEndpoints: others,
    };
  }

  const createBody: Record<string, string> = {
    url: AIPIFY_STRIPE_LIVE_WEBHOOK_URL,
    description: "Aipify APP Production commerce fulfillment",
  };
  AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS.forEach((event, index) => {
    createBody[`enabled_events[${index}]`] = event;
  });

  const created = await stripeForm<StripeWebhookEndpoint>(
    secret,
    "POST",
    "/webhook_endpoints",
    createBody
  );
  if (created.status >= 400) {
    const classified = classifyStripeApiFailure({
      status: created.status,
      message: created.data.error?.message ?? "create_webhook_endpoint_failed",
    });
    return {
      ok: false,
      reason: classified.kind === "permission_denied" ? "permission_denied" : "stripe_error",
      message: classified.message,
      missingPermission: classified.kind === "permission_denied" ? classified.missingPermission : null,
    };
  }

  const signingSecret =
    typeof created.data.secret === "string" && created.data.secret.startsWith("whsec_")
      ? created.data.secret
      : null;

  return {
    ok: true,
    action: "created",
    endpoint: summarize(created.data),
    signingSecret,
    otherLiveEndpoints: others,
  };
}
