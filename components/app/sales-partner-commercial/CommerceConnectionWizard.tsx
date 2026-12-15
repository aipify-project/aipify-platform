"use client";

/**
 * Six-step Commerce Integration connection wizard.
 * Live authorize capability comes from server authorize-status — never client env.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  KeyRound,
  Layers,
  ShieldCheck,
  Store,
  TestTube2,
  Upload,
  X,
} from "lucide-react";
import {
  CIC_WIZARD_STEP_DEFS,
  advanceCicWizardStep,
  createCicWizardSession,
  getCicAdapter,
  mapCicScopesToLabelKeys,
  refreshWizardDisabledReason,
  retreatCicWizardStep,
  type CicProviderId,
  type CicWizardSession,
} from "@/lib/commerce-integration-center";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { IntegrationProviderLogo } from "./IntegrationProviderLogo";

type Props = {
  labels: SalesPartnerCommercialLabels;
  providerId: CicProviderId;
  initialAuthorized?: boolean;
  initialConnectionId?: string | null;
  onClose: () => void;
};

type AuthorizeStatus = {
  ok: boolean;
  canAuthorize: boolean;
  readiness?: "ready" | "unavailable";
  method: "oauth2" | "api_key" | "not_prepared";
  startPath: string | null;
  vaultSavePath: string | null;
  requestedScopes: string[];
};

function stepTitle(
  key: (typeof CIC_WIZARD_STEP_DEFS)[number]["labelKey"],
  labels: SalesPartnerCommercialLabels,
): string {
  return labels[key];
}

function disabledCopy(
  key: CicWizardSession["disabledReasonKey"],
  labels: SalesPartnerCommercialLabels,
): string | null {
  if (!key) return null;
  if (key === "cicWizardBlockedAwaitingAuthYes") {
    return labels.cicWizardBlockedUnavailable;
  }
  return labels[key];
}

function scopeLabel(
  key: ReturnType<typeof mapCicScopesToLabelKeys>[number],
  labels: SalesPartnerCommercialLabels,
): string {
  return labels[key];
}

export function CommerceConnectionWizard({
  labels,
  providerId,
  initialAuthorized = false,
  initialConnectionId = null,
  onClose,
}: Props) {
  const [session, setSession] = useState<CicWizardSession>(() => {
    const base = createCicWizardSession(providerId);
    if (!initialAuthorized) return base;
    return refreshWizardDisabledReason({
      ...base,
      step: "test",
      scopesReviewed: true,
      merchantConsentAck: true,
      authorizedVerified: true,
      liveAuthorizeAvailable: true,
      externalAccountLabel: "authorized",
    });
  });
  const adapter = useMemo(() => getCicAdapter(providerId), [providerId]);
  const stepDef = CIC_WIZARD_STEP_DEFS.find((s) => s.id === session.step)!;
  const blocked = disabledCopy(session.disabledReasonKey, labels);
  const [shopDomain, setShopDomain] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [consumerKey, setConsumerKey] = useState("");
  const [consumerSecret, setConsumerSecret] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(
    initialAuthorized ? labels.cicWizardAuthorizeSaved : null,
  );
  const [connectionId, setConnectionId] = useState<string | null>(
    initialConnectionId,
  );
  const [testBusy, setTestBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthorizeStatus | null>(null);

  const isShopify = providerId === "shopify";
  const isWoo = providerId === "woocommerce";

  useEffect(() => {
    let cancelled = false;
    async function loadStatus() {
      try {
        const res = await fetch(
          `/api/app/sales-partner/commerce-integrations/authorize-status?providerId=${encodeURIComponent(providerId)}`,
          { credentials: "same-origin" },
        );
        const body = (await res.json().catch(() => null)) as AuthorizeStatus | null;
        if (cancelled) return;
        if (!res.ok || !body?.ok) {
          setAuthStatus(null);
          setSession((prev) =>
            refreshWizardDisabledReason({
              ...prev,
              liveAuthorizeAvailable: false,
            }),
          );
          return;
        }
        setAuthStatus(body);
        setSession((prev) =>
          refreshWizardDisabledReason({
            ...prev,
            liveAuthorizeAvailable: body.canAuthorize === true,
            environment: "live",
          }),
        );
      } catch {
        if (cancelled) return;
        setSession((prev) =>
          refreshWizardDisabledReason({
            ...prev,
            liveAuthorizeAvailable: false,
          }),
        );
      }
    }
    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [providerId]);

  const scopeKeys = useMemo(() => {
    const scopes =
      authStatus?.requestedScopes?.length
        ? authStatus.requestedScopes
        : adapter?.requestedScopes ?? [];
    return mapCicScopesToLabelKeys(scopes);
  }, [authStatus, adapter]);

  async function startShopifyAuthorize() {
    if (!authStatus?.canAuthorize || authStatus.method !== "oauth2" || !authStatus.startPath) {
      setAuthNotice(labels.cicWizardBlockedUnavailable);
      return;
    }
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await fetch(authStatus.startPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop: shopDomain,
          merchant_consent: session.merchantConsentAck,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        authorize_url?: string;
        error?: string;
      } | null;
      if (!res.ok || !body?.authorize_url) {
        if (body?.error === "platform_credentials_not_configured") {
          setAuthNotice(labels.cicWizardSetupUnavailable);
        } else if (body?.error === "invalid_shop_domain") {
          setAuthNotice(labels.cicWizardShopifyShopInvalid);
        } else {
          setAuthNotice(labels.cicWizardAuthorizeFailed);
        }
        return;
      }
      window.location.assign(body.authorize_url);
    } catch {
      setAuthNotice(labels.cicWizardAuthorizeFailed);
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveWooCredentials() {
    if (!authStatus?.canAuthorize || authStatus.method !== "api_key" || !authStatus.vaultSavePath) {
      setAuthNotice(labels.cicWizardBlockedUnavailable);
      return;
    }
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await fetch(authStatus.vaultSavePath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeUrl,
          consumerKey,
          consumerSecret,
          merchant_consent: session.merchantConsentAck,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        stored?: boolean;
        connection_id?: string;
        error?: string;
      } | null;
      if (!res.ok || !body?.stored || !body.connection_id) {
        setAuthNotice(labels.cicWizardAuthorizeFailed);
        return;
      }
      setConnectionId(body.connection_id);
      setConsumerKey("");
      setConsumerSecret("");
      setSession(
        refreshWizardDisabledReason({
          ...session,
          authorizedVerified: true,
          liveAuthorizeAvailable: true,
        }),
      );
      setAuthNotice(labels.cicWizardAuthorizeSaved);
    } catch {
      setAuthNotice(labels.cicWizardAuthorizeFailed);
    } finally {
      setAuthBusy(false);
    }
  }

  async function runConnectionTest() {
    if (!connectionId) {
      setAuthNotice(labels.cicWizardBlockedNeedsServerAuth);
      return;
    }
    setTestBusy(true);
    setAuthNotice(null);
    try {
      const res = await fetch(
        "/api/app/sales-partner/commerce-integrations/health",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ connectionId, providerId }),
        },
      );
      const body = (await res.json().catch(() => null)) as {
        success?: boolean;
        ok?: boolean;
      } | null;
      if (!res.ok || body?.success === false || body?.ok === false) {
        setAuthNotice(labels.cicWizardTestFailed);
        return;
      }
      setSession(
        refreshWizardDisabledReason({
          ...session,
          healthPassed: true,
          liveAuthorizeAvailable: true,
        }),
      );
      setAuthNotice(labels.cicWizardTestPassed);
    } catch {
      setAuthNotice(labels.cicWizardTestFailed);
    } finally {
      setTestBusy(false);
    }
  }

  const authorizeTitle = isShopify
    ? labels.cicWizardShopifyConnectTitle
    : isWoo
      ? labels.cicWizardWooConnectTitle
      : labels.cicWizardAuthorizeHeading;
  const authorizeBody = isShopify
    ? labels.cicWizardShopifyConnectBody
    : isWoo
      ? labels.cicWizardWooConnectBody
      : labels.cicWizardAuthorizeBody;
  const primaryConnectLabel = isShopify
    ? labels.cicWizardShopifyConnectAction
    : isWoo
      ? labels.cicWizardWooConnectAction
      : labels.cicWizardAuthorizeAction;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/30 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cic-wizard-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white shadow-lg">
        <header className="flex items-start justify-between gap-3 border-b border-[color:var(--aipify-border)] px-5 py-4">
          <div className="flex gap-3">
            <IntegrationProviderLogo providerId={providerId} size="sm" />
            <div>
              <h2 id="cic-wizard-title" className="font-semibold">
                {isShopify
                  ? labels.cicWizardShopifyConnectTitle
                  : isWoo
                    ? labels.cicWizardWooConnectTitle
                    : labels.cicWizardTitle}
              </h2>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[color:var(--aipify-border)]"
            aria-label={labels.cicWizardCancel}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <ol
          className="flex flex-wrap gap-2 border-b border-[color:var(--aipify-border)] px-5 py-3"
          aria-label={labels.cicWizardStepsLabel}
        >
          {CIC_WIZARD_STEP_DEFS.map((s) => {
            const active = s.id === session.step;
            const done = s.index < stepDef.index;
            const StepIcon =
              s.id === "select_system"
                ? Layers
                : s.id === "select_account"
                  ? Store
                  : s.id === "review_permissions"
                    ? KeyRound
                    : s.id === "authorize"
                      ? ShieldCheck
                      : s.id === "test"
                        ? TestTube2
                        : Upload;
            return (
              <li
                key={s.id}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                  active
                    ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)] shadow-sm"
                    : done
                      ? "border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/60 text-[color:var(--aipify-text-primary)]"
                      : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-muted)]"
                }`}
              >
                {done ? (
                  <CheckCircle className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden />
                ) : (
                  <StepIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                )}
                <span>{stepTitle(s.labelKey, labels)}</span>
              </li>
            );
          })}
        </ol>

        <div className="space-y-4 px-5 py-4">
          {session.step === "select_system" || session.step === "select_account" ? (
            <div className="rounded-xl border border-[color:var(--aipify-border)] p-4">
              <p className="text-sm font-medium">{labels.cicWizardAccountHeading}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardAccountBody}
              </p>
            </div>
          ) : null}

          {session.step === "review_permissions" ? (
            <div className="rounded-xl border border-[color:var(--aipify-border)] p-4">
              <p className="text-sm font-medium">{labels.cicWizardScopesHeading}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardScopesIntro}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                {scopeKeys.map((key) => (
                  <li key={key}>{scopeLabel(key, labels)}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardScopesSecurityNote}
              </p>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={session.scopesReviewed}
                  onChange={(e) =>
                    setSession(
                      refreshWizardDisabledReason({
                        ...session,
                        scopesReviewed: e.target.checked,
                      }),
                    )
                  }
                />
                <span>{labels.cicWizardScopesConfirm}</span>
              </label>
            </div>
          ) : null}

          {session.step === "authorize" ? (
            <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] p-4">
              <div className="flex gap-2">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[color:var(--aipify-companion-purple)]" />
                <div>
                  <p className="text-sm font-medium">{authorizeTitle}</p>
                  <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                    {authorizeBody}
                  </p>
                </div>
              </div>

              {session.liveAuthorizeAvailable === null ? (
                <p className="text-sm text-[color:var(--aipify-text-muted)]">
                  {labels.cicWizardBlockedLoading}
                </p>
              ) : null}

              {session.liveAuthorizeAvailable === false ? (
                <div className="space-y-3 rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-3">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.cicWizardBlockedUnavailable}
                  </p>
                  <Link
                    href="/app/support-ai-engine"
                    className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
                  >
                    {labels.cicWizardContactSupport}
                  </Link>
                </div>
              ) : null}

              {session.liveAuthorizeAvailable === true ? (
                <div className="space-y-3">
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={session.merchantConsentAck}
                      onChange={(e) =>
                        setSession(
                          refreshWizardDisabledReason({
                            ...session,
                            merchantConsentAck: e.target.checked,
                          }),
                        )
                      }
                    />
                    <span>{labels.cicWizardMerchantConsent}</span>
                  </label>

                  {isShopify ? (
                    <div className="space-y-2">
                      <label className="block text-sm font-medium" htmlFor="cic-shop-domain">
                        {labels.cicWizardShopifyShopLabel}
                      </label>
                      <input
                        id="cic-shop-domain"
                        type="text"
                        autoComplete="off"
                        placeholder={labels.cicWizardShopifyShopPlaceholder}
                        value={shopDomain}
                        onChange={(e) => setShopDomain(e.target.value)}
                        className="min-h-10 w-full rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm"
                      />
                      <button
                        type="button"
                        disabled={
                          authBusy ||
                          !session.merchantConsentAck ||
                          !shopDomain.trim()
                        }
                        onClick={() => void startShopifyAuthorize()}
                        className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {primaryConnectLabel}
                      </button>
                    </div>
                  ) : null}

                  {isWoo ? (
                    <div className="space-y-2">
                      <label className="block text-sm font-medium" htmlFor="cic-woo-url">
                        {labels.cicWizardWooStoreLabel}
                      </label>
                      <input
                        id="cic-woo-url"
                        type="url"
                        autoComplete="off"
                        value={storeUrl}
                        onChange={(e) => setStoreUrl(e.target.value)}
                        className="min-h-10 w-full rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm"
                      />
                      <label className="block text-sm font-medium" htmlFor="cic-woo-key">
                        {labels.cicWizardWooKeyLabel}
                      </label>
                      <input
                        id="cic-woo-key"
                        type="password"
                        autoComplete="off"
                        value={consumerKey}
                        onChange={(e) => setConsumerKey(e.target.value)}
                        className="min-h-10 w-full rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm"
                      />
                      <label className="block text-sm font-medium" htmlFor="cic-woo-secret">
                        {labels.cicWizardWooSecretLabel}
                      </label>
                      <input
                        id="cic-woo-secret"
                        type="password"
                        autoComplete="off"
                        value={consumerSecret}
                        onChange={(e) => setConsumerSecret(e.target.value)}
                        className="min-h-10 w-full rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm"
                      />
                      <button
                        type="button"
                        disabled={
                          authBusy ||
                          !session.merchantConsentAck ||
                          !storeUrl.trim() ||
                          !consumerKey.trim() ||
                          !consumerSecret.trim()
                        }
                        onClick={() => void saveWooCredentials()}
                        className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {primaryConnectLabel}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {authNotice ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{authNotice}</p>
              ) : null}
            </div>
          ) : null}

          {session.step === "test" ? (
            <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] p-4">
              <p className="text-sm font-medium">{labels.cicWizardTestHeading}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardTestBody}
              </p>
              <button
                type="button"
                disabled={testBusy || !session.authorizedVerified}
                onClick={() => void runConnectionTest()}
                className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {labels.cicWizardTestAction}
              </button>
              {authNotice ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{authNotice}</p>
              ) : null}
            </div>
          ) : null}

          {session.step === "import_activate" ? (
            <div className="rounded-xl border border-[color:var(--aipify-border)] p-4">
              <p className="text-sm font-medium">{labels.cicWizardImportHeading}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicWizardImportBody}
              </p>
            </div>
          ) : null}

          {blocked && session.step !== "authorize" ? (
            <p className="text-sm text-[color:var(--aipify-text-muted)]">{blocked}</p>
          ) : null}
          {blocked &&
          session.step === "authorize" &&
          session.disabledReasonKey === "cicWizardBlockedNeedsServerAuth" ? (
            <p className="text-sm text-[color:var(--aipify-text-muted)]">{blocked}</p>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--aipify-border)] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
          >
            {labels.cicWizardCancel}
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={stepDef.index <= 1}
              onClick={() => setSession(retreatCicWizardStep(session))}
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {labels.cicWizardBack}
            </button>
            <button
              type="button"
              disabled={Boolean(session.disabledReasonKey) || stepDef.index >= 6}
              title={blocked ?? undefined}
              onClick={() => {
                if (session.step === "select_account") {
                  setSession(
                    advanceCicWizardStep({
                      ...session,
                      externalAccountLabel: "selected",
                    }),
                  );
                  return;
                }
                setSession(advanceCicWizardStep(session));
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {labels.cicWizardContinue}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
