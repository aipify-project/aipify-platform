"use client";

import { useCallback, useEffect, useState } from "react";
import { AipifyEmptyState } from "@/components/branding";
import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { TOKEN_SECURITY_RULES } from "@/lib/install/token-policy";
import { getCompanyInstallations } from "@/lib/tenant/get-installations";
import type { Installation } from "@/lib/tenant/types";
import { createClient } from "@/lib/supabase/client";

type DeveloperSettingsPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    pulseLabel: string;
    advancedNotice: string;
    tokens: string;
    tokensHint: string;
    rotate: string;
    rotating: string;
    rotated: string;
    rotateError: string;
    rotateConfirm: string;
    diagnostics: string;
    diagnosticsHint: string;
    securityRules: string;
    installations: string;
    noInstallations: string;
    tokenMasked: string;
  };
};

export function DeveloperSettingsPanel({ labels }: DeveloperSettingsPanelProps) {
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [loading, setLoading] = useState(true);
  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [revealedToken, setRevealedToken] = useState<{
    installationId: string;
    token: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const supabase = createClient();
      const rows = await getCompanyInstallations(supabase);
      setInstallations(rows);
    } catch {
      setInstallations([]);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleRotate(installationId: string) {
    if (typeof window !== "undefined" && !window.confirm(labels.rotateConfirm)) {
      return;
    }

    setRotatingId(installationId);
    setError(null);
    setRevealedToken(null);

    const res = await fetch(`/api/installations/${installationId}/rotate-token`, {
      method: "POST",
    });

    setRotatingId(null);

    if (!res.ok) {
      setError(labels.rotateError);
      return;
    }

    const data = (await res.json()) as { installation_token?: string };
    if (data.installation_token) {
      setRevealedToken({
        installationId,
        token: data.installation_token,
      });
    }
    await refresh();
  }

  if (loading) {
    return <AipifyLoadingState message={labels.loading} centered />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-aipify-text">{labels.title}</h1>
        <p className="mt-2 text-sm text-aipify-text-secondary">{labels.subtitle}</p>
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {labels.advancedNotice}
        </p>
      </div>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-aipify-text">{labels.tokens}</h2>
        <p className="mt-1 text-sm text-aipify-text-secondary">{labels.tokensHint}</p>

        {loadFailed ? (
          <div className="mt-4">
            <AipifyEmptyState message={labels.empty} pulseLabel={labels.pulseLabel} />
          </div>
        ) : installations.length === 0 ? (
          <div className="mt-4">
            <AipifyEmptyState message={labels.noInstallations} pulseLabel={labels.pulseLabel} />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-aipify-border">
            {installations.map((install) => (
              <li key={install.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-medium text-aipify-text">
                    {install.name ?? install.site_url ?? install.id}
                  </div>
                  <div className="text-aipify-text-secondary">{labels.tokenMasked}</div>
                </div>
                <button
                  type="button"
                  disabled={rotatingId === install.id}
                  onClick={() => void handleRotate(install.id)}
                  className="rounded-xl border border-aipify-border px-3 py-1.5 text-xs font-medium text-aipify-text hover:bg-aipify-canvas disabled:opacity-50"
                >
                  {rotatingId === install.id ? labels.rotating : labels.rotate}
                </button>
              </li>
            ))}
          </ul>
        )}

        {revealedToken ? (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm">
            <p className="font-medium text-indigo-900">{labels.rotated}</p>
            <code className="mt-2 block break-all text-xs text-indigo-800">
              {revealedToken.token}
            </code>
          </div>
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-aipify-text">{labels.diagnostics}</h2>
        <p className="mt-1 text-sm text-aipify-text-secondary">{labels.diagnosticsHint}</p>
        <p className="mt-3 text-sm text-aipify-text">
          {labels.installations}: {installations.length}
        </p>
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-aipify-text">{labels.securityRules}</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-aipify-text-secondary">
          {TOKEN_SECURITY_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
