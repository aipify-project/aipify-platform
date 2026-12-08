"use client";

/**
 * Six-step Commerce Integration connection wizard (Phase B).
 * Authorize/test never simulate success — CTAs stay blocked until server verification.
 */

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  KeyRound,
  Layers,
  Plug,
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
  prepareCicAuthorizeFlow,
  refreshWizardDisabledReason,
  retreatCicWizardStep,
  type CicProviderId,
  type CicWizardSession,
} from "@/lib/commerce-integration-center";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  providerId: CicProviderId;
  /** Set after OAuth callback redirect — server-verified only. */
  initialAuthorized?: boolean;
  initialConnectionId?: string | null;
  onClose: () => void;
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
      externalAccountLabel: "oauth_callback",
    });
  });
  const adapter = useMemo(() => getCicAdapter(providerId), [providerId]);
  const authorizePrep = useMemo(() => prepareCicAuthorizeFlow(providerId), [providerId]);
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

  async function startShopifyAuthorize() {
    if (authorizePrep.method !== "oauth2" || !authorizePrep.liveOAuth) return;
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await fetch(authorizePrep.startPath, {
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
        setAuthNotice(
          body?.error === "platform_credentials_not_configured"
            ? labels.cicWizardPlatformCredMissing
            : labels.cicWizardAuthorizeFailed,
        );
        return;
      }
      window.location.assign(body.authorize_url);
    } catch {
      setAuthNotice(labels.cicWizardAuthorizeFailed);
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveWooVault() {
    if (authorizePrep.method !== "api_key" || !authorizePrep.liveOAuth) return;
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await fetch(authorizePrep.vaultSavePath, {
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
      const useCicLiveHealth =
        providerId === "shopify" || providerId === "woocommerce";
      const res = await fetch(
        useCicLiveHealth
          ? "/api/app/sales-partner/commerce-integrations/health"
          : "/api/app-portal/integrations/test",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            useCicLiveHealth
              ? { connectionId, providerId }
              : { connection_id: connectionId },
          ),
        },
      );
      const body = (await res.json().catch(() => null)) as {
        success?: boolean;
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || body?.success === false || body?.ok === false) {
        setAuthNotice(labels.cicWizardTestFailed);
        return;
      }
      setSession(
        refreshWizardDisabledReason({
          ...session,
          healthPassed: true,
        }),
      );
      setAuthNotice(labels.cicWizardTestPassed);
    } catch {
      setAuthNotice(labels.cicWizardTestFailed);
    } finally {
      setTestBusy(false);
    }
  }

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
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]">
              <Plug className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <h2 id="cic-wizard-title" className="font-semibold">
                {labels.cicWizardTitle}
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
              <p className="mt-3 text-sm">
                <span className="font-medium">{labels.cicWizardEnvironment}: </span>
                {session.environment === "test"
                  ? labels.cicWizardEnvTest
                  : labels.cicWizardEnvLive}
              </p>
            </div>
          ) : null}

          {session.step === "review_permissions" ? (
            <div className="rounded-xl border border-[color:var(--aipify-border)] p-4">
              <p className="text-sm font-medium">{labels.cicWizardScopesHeading}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                {(adapter?.requestedScopes ?? []).map((scope) => (
                  <li key={scope}>{scope}</li>
                ))}
              </ul>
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
                  <p className="text-sm font-medium">{labels.cicWizardAuthorizeHeading}</p>
                  <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.cicWizardAuthorizeBody}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-3 text-sm">
                <p className="font-medium">{labels.cicWizardPlatformCredHeading}</p>
                <p className="mt-1 text-[color:var(--aipify-text-secondary)]">
                  {labels.cicWizardPlatformCredBody}
                </p>
                <p className="mt-3 font-medium">{labels.cicWizardMerchantAuthHeading}</p>
                <p className="mt-1 text-[color:var(--aipify-text-secondary)]">
                  {labels.cicWizardMerchantAuthBody}
                </p>
                {authorizePrep.method === "oauth2" ? (
                  <p className="mt-3 text-[color:var(--aipify-text-muted)]">
                    {authorizePrep.liveOAuth
                      ? labels.cicWizardShopifyLiveHint
                      : labels.cicWizardShopifyPrepHint}
                  </p>
                ) : null}
                {authorizePrep.method === "api_key" ? (
                  <p className="mt-3 text-[color:var(--aipify-text-muted)]">
                    {authorizePrep.liveOAuth
                      ? labels.cicWizardWooLiveHint
                      : labels.cicWizardWooPrepHint}
                  </p>
                ) : null}
                <p className="mt-3 text-[color:var(--aipify-text-muted)]">
                  {labels.cicWizardVaultOnlyHint}
                </p>
              </div>

              {authorizePrep.liveOAuth ? (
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

                  {authorizePrep.method === "oauth2" ? (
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
                        {labels.cicWizardAuthorizeAction}
                      </button>
                      {!authorizePrep.platformAppConfigured ? (
                        <p className="text-sm text-[color:var(--aipify-text-muted)]">
                          {labels.cicWizardPlatformCredMissing}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {authorizePrep.method === "api_key" ? (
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
                        onClick={() => void saveWooVault()}
                        className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {labels.cicWizardVaultSaveAction}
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
              {authorizePrep.liveOAuth ? (
                <button
                  type="button"
                  disabled={testBusy || !session.authorizedVerified}
                  onClick={() => void runConnectionTest()}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {labels.cicWizardTestAction}
                </button>
              ) : null}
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

          {blocked ? (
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
                      externalAccountLabel: "pending_selection",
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
