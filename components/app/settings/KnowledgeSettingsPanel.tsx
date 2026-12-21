"use client";

import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { parseKnowledgeSettings, type KnowledgeSettings } from "@/lib/aipify/knowledge";

type KnowledgeSettingsPanelProps = {
  labels: {
    title: string;
    askKompis: string;
    description: string;
    privacy: string;
    loading: string;
    back: string;
    save: string;
    saved: string;
    loadError: string;
    retry: string;
    saveError: string;
    upgradeTitle: string;
    upgradeBody: string;
    upgradeCta: string;
    centerLink: string;
    fields: Record<string, string>;
  };
};

export function KnowledgeSettingsPanel({ labels }: KnowledgeSettingsPanelProps) {
  const [settings, setSettings] = useState<KnowledgeSettings | null>(null);
  const [hasAccess, setHasAccess] = useState(true);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetch("/api/aipify/knowledge/settings");
    if (res.ok) {
      const parsed = parseKnowledgeSettings(await res.json());
      setHasAccess(parsed.has_access);
      setUpgradeRequired(parsed.upgrade_required);
      setSettings(parsed.settings);
    } else {
      setSettings(null);
      setLoadError(labels.loadError);
    }
    setLoading(false);
  }, [labels.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!settings) return;
    setSaveError(null);
    const res = await fetch("/api/aipify/knowledge/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (!res.ok) {
      setSaved(false);
      setSaveError(labels.saveError);
      return;
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
    void load();
  }

  function patch<K extends keyof KnowledgeSettings>(key: K, value: KnowledgeSettings[K]) {
    if (!settings) return;
    setSettings({ ...settings, [key]: value });
  }

  if (loading) return <AipifyLoadingState message={labels.loading} centered />;

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <Link href="/app/settings" className="text-sm text-indigo-600 hover:underline">{labels.back}</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold">{labels.title}</h1>
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.title}`}
          />
        </div>
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white hover:bg-[#6D28D9]"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  if (upgradeRequired || !hasAccess) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <Link href="/app/settings" className="text-sm text-indigo-600 hover:underline">{labels.back}</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold">{labels.title}</h1>
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.title}`}
          />
        </div>
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-medium">{labels.upgradeTitle}</h2>
          <p className="mt-2 text-sm text-gray-600">{labels.upgradeBody}</p>
          <Link href="/app/settings/billing" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white">{labels.upgradeCta}</Link>
        </div>
      </div>
    );
  }

  if (!settings) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <Link href="/app/settings" className="text-sm text-indigo-600 hover:underline">{labels.back}</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold">{labels.title}</h1>
        <HomeKompisHelpButton
          label={labels.askKompis}
          query={`${labels.askKompis}: ${labels.title}`}
        />
      </div>
      <p className="text-sm text-gray-600">{labels.description}</p>
      <p className="text-xs text-gray-500">{labels.privacy}</p>
      <Link href="/app/knowledge-center" className="block text-sm text-indigo-600 hover:underline">{labels.centerLink}</Link>

      <div className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
        {[
          ["enabled", labels.fields.enable],
          ["use_global_knowledge", labels.fields.useGlobal],
          ["allow_tenant_articles", labels.fields.allowTenant],
          ["allow_ai_gap_drafts", labels.fields.aiDrafts],
          ["require_review_before_publish", labels.fields.requireReview],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings[key as keyof KnowledgeSettings] as boolean}
              onChange={(e) => patch(key as keyof KnowledgeSettings, e.target.checked as KnowledgeSettings[keyof KnowledgeSettings])} />
            <span>{label}</span>
          </label>
        ))}
        <label className="block text-sm">
          <span className="font-medium">{labels.fields.minConfidence}</span>
          <input type="number" step="0.05" min="0" max="1" className="mt-1 w-full rounded-lg border px-3 py-2"
            value={settings.minimum_answer_confidence} onChange={(e) => patch("minimum_answer_confidence", Number(e.target.value))} />
        </label>
        <label className="block text-sm">
          <span className="font-medium">{labels.fields.gapConfidence}</span>
          <input type="number" step="0.05" min="0" max="1" className="mt-1 w-full rounded-lg border px-3 py-2"
            value={settings.create_gap_below_confidence} onChange={(e) => patch("create_gap_below_confidence", Number(e.target.value))} />
        </label>
        {saveError ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{saveError}</p>
        ) : null}
        <button type="button" onClick={() => void save()} className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm text-white hover:bg-[#6D28D9]">
          {saved ? labels.saved : labels.save}
        </button>
      </div>
    </div>
  );
}
