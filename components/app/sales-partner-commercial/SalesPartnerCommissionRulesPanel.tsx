"use client";

import { useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  defaultMerchantCommissionRuleDraft,
  exampleCommissionMajor,
  MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED,
  validateMerchantCommissionRuleDraft,
  type MerchantCommissionMode,
  type MerchantCommissionRuleDraft,
} from "@/lib/sales-partner-commercial-product/commission-rules";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = { labels: SalesPartnerCommercialLabels };

export function SalesPartnerCommissionRulesPanel({ labels }: Props) {
  const [rule, setRule] = useState<MerchantCommissionRuleDraft>(defaultMerchantCommissionRuleDraft());
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const example = exampleCommissionMajor(rule);

  function selectMode(mode: MerchantCommissionMode) {
    setRule((prev) => ({ ...prev, mode }));
  }

  async function onSave() {
    const validated = validateMerchantCommissionRuleDraft(rule);
    if (!validated.ok) {
      setNotice(labels.commissionRuleInvalid);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/commission-rules", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.value),
      });
      const data = (await res.json().catch(() => null)) as { persisted?: boolean } | null;
      setNotice(
        data?.persisted === true ? labels.commissionRuleSaved : labels.commissionRuleSaveBlocked,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`${AppLayoutClasses.card} space-y-4`}>
      <header className="space-y-1">
        <h2 className="font-semibold">{labels.commissionRuleTitle}</h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.commissionRuleSubtitle}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {(["fixed", "percent"] as const).map((mode) => {
          const selected = rule.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => selectMode(mode)}
              className={`rounded-xl px-4 py-3 text-sm font-medium ${
                selected
                  ? "border-2 border-emerald-500 bg-white"
                  : "border border-[color:var(--aipify-border)] bg-white"
              }`}
            >
              {mode === "fixed" ? labels.commissionRuleFixed : labels.commissionRulePercent}
            </button>
          );
        })}
      </div>

      {rule.mode === "fixed" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm space-y-1">
            <span>{labels.commissionRuleAmount}</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={rule.fixedAmountMajor ?? ""}
              onChange={(e) =>
                setRule((prev) => ({
                  ...prev,
                  fixedAmountMajor: e.target.value === "" ? null : Number(e.target.value),
                }))
              }
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm space-y-1">
            <span>{labels.commissionRuleCurrency}</span>
            <input
              value={rule.currency ?? ""}
              onChange={(e) => setRule((prev) => ({ ...prev, currency: e.target.value }))}
              className="w-full rounded-xl border px-3 py-2"
              maxLength={3}
            />
          </label>
        </div>
      ) : (
        <label className="block text-sm space-y-1 max-w-xs">
          <span>{labels.commissionRulePercent}</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={rule.percentOfEligible ?? ""}
            onChange={(e) =>
              setRule((prev) => ({
                ...prev,
                percentOfEligible: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
            className="w-full rounded-xl border px-3 py-2"
          />
        </label>
      )}

      <label className="block text-sm space-y-1 max-w-xs">
        <span>{labels.commissionRuleApprovalDelay}</span>
        <input
          type="number"
          min={0}
          max={365}
          value={rule.approvalDelayDays ?? ""}
          onChange={(e) =>
            setRule((prev) => ({
              ...prev,
              approvalDelayDays: e.target.value === "" ? null : Number(e.target.value),
            }))
          }
          className="w-full rounded-xl border px-3 py-2"
          placeholder={labels.commissionRuleManualReview}
        />
      </label>

      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {labels.commissionRuleExample.replace(
          "{amount}",
          example == null ? "—" : String(example),
        )}
      </p>

      <button
        type="button"
        disabled={saving || !MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED}
        onClick={() => void onSave()}
        className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {labels.save}
      </button>
      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.commissionRuleSaveBlocked}
        </p>
      )}
    </section>
  );
}
