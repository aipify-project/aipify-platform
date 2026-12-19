"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Percent, Scale } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CommissionChoiceTile } from "@/components/app/sales-partner-commercial/CommissionChoiceTile";
import { CommissionSplitPreview } from "@/components/app/sales-partner-commercial/CommissionSplitPreview";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import {
  defaultMerchantCommissionRuleDraft,
  validateMerchantCommissionRuleDraft,
  type MerchantCommissionMode,
  type MerchantCommissionRuleDraft,
} from "@/lib/sales-partner-commercial-product/commission-rules";
import { computeCommissionSplitPreview } from "@/lib/sales-partner-commercial-product/commission-split-preview";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

export function SalesPartnerCommissionRulesPanel({ labels, locale = "en" }: Props) {
  const [rule, setRule] = useState<MerchantCommissionRuleDraft>(defaultMerchantCommissionRuleDraft());
  const [loading, setLoading] = useState(true);
  const [persisted, setPersisted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [writesActivated, setWritesActivated] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const split = useMemo(
    () =>
      computeCommissionSplitPreview({
        orderNetMajor: rule.exampleOrderNetMajor,
        mode: rule.mode,
        fixedAmountMajor: rule.fixedAmountMajor,
        percentOfEligible: rule.percentOfEligible,
      }),
    [rule],
  );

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
          writesActivated?: boolean;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data) {
          setLoadError(true);
          setNotice(labels.retry);
          return;
        }
        setLoadError(false);
        setWritesActivated(data.writesActivated === true);
        if (data.rule) {
          setRule({ ...defaultMerchantCommissionRuleDraft(), ...data.rule });
          setPersisted(data.persisted === true);
        }
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setNotice(labels.retry);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [labels.retry, reloadTick]);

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
        setNotice(writesActivated ? labels.retry : labels.commissionRuleSaveBlocked);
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

  if (loadError) {
    return (
      <div className={`${AppLayoutClasses.sectionGap}`}>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="alert">
          {labels.retry}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setLoadError(false);
            setReloadTick((n) => n + 1);
          }}
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  const invalidMessage =
    split.ok === false
      ? split.reason === "fixed_exceeds_order"
        ? labels.commissionSplitFixedExceedsOrder
        : split.reason === "percent_out_of_bounds"
          ? labels.commissionSplitPercentInvalid
          : split.reason === "empty"
            ? labels.commissionSplitEmpty
            : labels.commissionRuleInvalid
      : null;

  return (
    <div className={AppLayoutClasses.sectionGap}>
      <SettingsSectionCard
        title={labels.commissionRuleTitle}
        description={labels.commissionRuleSubtitle}
        icon={Percent}
        statusLabel={
          writesActivated
            ? persisted
              ? labels.settingsBadgeReady
              : labels.settingsBadgeDraft
            : labels.settingsBadgeRequiresActivation
        }
        statusKind={
          writesActivated
            ? persisted
              ? "completed"
              : "waiting"
            : "restricted"
        }
      >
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
          {persisted ? labels.commissionRulePersistedHint : labels.commissionRuleUnsetHint}
        </p>
        {!writesActivated ? (
          <SettingsGatedCallout
            title={labels.settingsBadgeRequiresActivation}
            body={labels.commissionRuleSaveBlocked}
            statusLabel={labels.settingsBadgeNotActivated}
          />
        ) : null}
      </SettingsSectionCard>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <SettingsSectionCard
          title={labels.productCommissionSectionCommission}
          icon={Scale}
          className="space-y-4"
        >
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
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

          <label className="block space-y-1 text-sm">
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
              className="w-full max-w-xs rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
            />
            <span className="block text-xs text-[color:var(--aipify-text-muted)]">
              {labels.commissionRuleExampleBasis}
            </span>
          </label>

          <SettingsActionFooter
            note={
              notice ??
              (!writesActivated ? labels.commissionRuleSaveBlocked : undefined)
            }
          >
            <button
              type="button"
              disabled={saving || !writesActivated}
              onClick={() => void onSave()}
              className="inline-flex min-h-9 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              title={!writesActivated ? labels.commissionRuleSaveBlocked : undefined}
            >
              {labels.save}
            </button>
          </SettingsActionFooter>
        </div>
        </SettingsSectionCard>

        <CommissionSplitPreview
          locale={locale}
          currency={rule.currency ?? ""}
          split={split.ok && rule.currency ? split : null}
          invalidMessage={
            rule.currency ? invalidMessage : labels.commissionRuleInvalid
          }
          labels={{
            exampleTitle: labels.commissionSplitExampleTitle,
            sellerEarns: labels.commissionSplitSellerEarns,
            companyKeeps: labels.commissionSplitCompanyKeeps,
            orderValue: labels.commissionSplitOrderValue,
            sellerCommission: labels.commissionSplitSellerCommission,
            beforeCosts: labels.commissionSplitBeforeCosts,
            sellerLegend: labels.commissionSplitSellerLegend,
            companyLegend: labels.commissionSplitCompanyLegend,
          }}
        />
      </div>
    </div>
  );
}
