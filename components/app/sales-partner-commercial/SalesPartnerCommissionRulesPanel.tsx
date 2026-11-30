"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CommissionChoiceTile } from "@/components/app/sales-partner-commercial/CommissionChoiceTile";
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
  const [loading, setLoading] = useState(true);
  const [persisted, setPersisted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const example = exampleCommissionMajor(rule);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/commission-rules", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          rule?: MerchantCommissionRuleDraft;
          persisted?: boolean;
        } | null;
        if (cancelled) return;
        if (data?.rule) {
          setRule({ ...defaultMerchantCommissionRuleDraft(), ...data.rule });
          setPersisted(data.persisted === true);
        }
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [labels.retry]);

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
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        rule?: MerchantCommissionRuleDraft;
      } | null;
      if (data?.persisted === true) {
        setPersisted(true);
        if (data.rule) setRule({ ...defaultMerchantCommissionRuleDraft(), ...data.rule });
        setNotice(labels.commissionRuleSaved);
      } else {
        setNotice(labels.commissionRuleSaveBlocked);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[160px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  return (
    <section className={`${AppLayoutClasses.card} space-y-5`}>
      <header className="space-y-1">
        <h2 className="font-semibold">{labels.commissionRuleTitle}</h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.commissionRuleSubtitle}
        </p>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.commissionRuleOverrideHint}{" "}
          <Link
            href="/app/sales-partner/sales?tab=products"
            className="underline text-[color:var(--aipify-link)]"
          >
            {labels.salesHubTabProducts}
          </Link>
        </p>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {persisted
            ? labels.commissionRulePersistedHint
            : labels.commissionRuleUnsetHint}
        </p>
      </header>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
          {labels.productCommissionSectionCommission}
        </p>
        <div className="flex flex-wrap gap-2">
          {(["fixed", "percent"] as const).map((mode) => (
            <CommissionChoiceTile
              key={mode}
              selected={rule.mode === mode}
              label={mode === "fixed" ? labels.commissionRuleFixed : labels.commissionRulePercent}
              onSelect={() => selectMode(mode)}
            />
          ))}
        </div>
      </div>

      {rule.mode === "fixed" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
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
              className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>{labels.commissionRuleCurrency}</span>
            <input
              value={rule.currency ?? ""}
              onChange={(e) => setRule((prev) => ({ ...prev, currency: e.target.value }))}
              className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
              maxLength={3}
            />
          </label>
        </div>
      ) : (
        <label className="block max-w-xs space-y-1 text-sm">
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
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
          />
        </label>
      )}

      <label className="block max-w-xs space-y-1 text-sm">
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
          className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
          placeholder={labels.commissionRuleManualReview}
        />
      </label>

      <div className="space-y-2 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
          {labels.productCommissionSectionExample}
        </p>
        <label className="block max-w-xs space-y-1 text-sm">
          <span>{labels.commissionRuleExampleOrderNet}</span>
          <input
            type="number"
            min={1}
            step="0.01"
            value={rule.exampleOrderNetMajor}
            onChange={(e) =>
              setRule((prev) => ({
                ...prev,
                exampleOrderNetMajor:
                  e.target.value === "" ? 1000 : Number(e.target.value) || 1000,
              }))
            }
            className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2"
          />
        </label>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.commissionRuleExampleBasis}
        </p>
        <p className="text-sm font-medium">
          {labels.commissionRuleExample.replace(
            "{amount}",
            example == null
              ? "—"
              : `${example}${rule.mode === "fixed" && rule.currency ? ` ${rule.currency}` : ""}`,
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving || !MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED}
          onClick={() => void onSave()}
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          {labels.save}
        </button>
      </div>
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
