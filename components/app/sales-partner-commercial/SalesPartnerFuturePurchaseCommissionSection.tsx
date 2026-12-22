"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Percent } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  FUTURE_PURCHASE_COMMISSION_MODELS,
  FUTURE_PURCHASE_DURATION_STARTS,
  FUTURE_PURCHASE_DURATION_UNITS,
  FUTURE_PURCHASE_RENEWAL_CHOICES,
  emptyFuturePurchasePolicySnapshot,
  parseFuturePurchasePolicySnapshot,
  type FuturePurchaseCommissionModel,
  type FuturePurchaseDurationStart,
  type FuturePurchaseDurationUnit,
  type FuturePurchasePolicySnapshot,
  type FuturePurchaseRenewalChoice,
} from "@/lib/sales-partner-commercial-product/future-purchase-commission-policy";

type Props = {
  labels: SalesPartnerCommercialLabels;
  endpoint?: string;
  productsHref?: string;
};

function statusKind(status: FuturePurchasePolicySnapshot["status"]) {
  if (status === "published") return "completed" as const;
  if (status === "draft") return "waiting" as const;
  if (status === "invalid") return "not_allowed" as const;
  return "needs_attention" as const;
}

export function SalesPartnerFuturePurchaseCommissionSection({
  labels,
  endpoint = "/api/app/sales-partner/future-purchase-commission",
  productsHref = "/app/sales-partner/sales?tab=products",
}: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState<FuturePurchasePolicySnapshot>(
    emptyFuturePurchasePolicySnapshot(),
  );
  const [selected, setSelected] = useState<FuturePurchaseCommissionModel | "">(
    "",
  );
  const [durationValue, setDurationValue] = useState("");
  const [durationUnit, setDurationUnit] = useState<FuturePurchaseDurationUnit | "">(
    "",
  );
  const [durationStart, setDurationStart] = useState<
    FuturePurchaseDurationStart | ""
  >("");
  const [durationOpenEnded, setDurationOpenEnded] = useState(false);
  const [renewalChoice, setRenewalChoice] = useState<
    FuturePurchaseRenewalChoice | ""
  >("");
  const [notice, setNotice] = useState<string | null>(null);
  const [coreReady, setCoreReady] = useState(false);

  const applyPolicy = useCallback((next: FuturePurchasePolicySnapshot) => {
    setPolicy(next);
    setSelected(next.model ?? "");
    setDurationValue(next.durationValue != null ? String(next.durationValue) : "");
    setDurationUnit(next.durationUnit ?? "");
    setDurationStart(next.durationStart ?? "");
    setDurationOpenEnded(next.durationOpenEnded);
    setRenewalChoice(next.renewalChoice ?? "");
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!response.ok || !data || data.ok !== true) {
        applyPolicy(emptyFuturePurchasePolicySnapshot());
        setCoreReady(false);
        setNotice(labels.futurePurchaseLoadFailed);
        return;
      }
      applyPolicy(parseFuturePurchasePolicySnapshot(data));
      setCoreReady(data.coreReady === true);
      setNotice(null);
    } catch {
      applyPolicy(emptyFuturePurchasePolicySnapshot());
      setCoreReady(false);
      setNotice(labels.futurePurchaseLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [applyPolicy, endpoint, labels.futurePurchaseLoadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  const statusLabel =
    policy.status === "published"
      ? labels.futurePurchaseStatusPublished
      : policy.status === "draft"
        ? labels.futurePurchaseStatusDraft
        : policy.status === "invalid"
          ? labels.futurePurchaseStatusInvalid
          : labels.futurePurchaseStatusNotConfigured;

  async function onSave() {
    if (!coreReady) {
      setNotice(labels.futurePurchaseWriterPendingBody);
      return;
    }
    if (!selected) {
      setNotice(labels.futurePurchaseSelectRequired);
      return;
    }
    setSaving(true);
    try {
      const parsedDuration = Number.parseInt(durationValue, 10);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selected,
          durationValue:
            Number.isInteger(parsedDuration) && parsedDuration > 0
              ? parsedDuration
              : null,
          durationUnit: durationUnit || null,
          durationStart: durationStart || null,
          durationOpenEnded,
          renewalChoice: renewalChoice || null,
        }),
      });
      const data = (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!response.ok || data?.persisted !== true) {
        setNotice(labels.futurePurchaseSaveBlocked);
        return;
      }
      applyPolicy(parseFuturePurchasePolicySnapshot(data));
      setNotice(labels.futurePurchaseDraftSaved);
    } catch {
      setNotice(labels.futurePurchaseSaveBlocked);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SettingsSectionCard
        title={labels.futurePurchaseTitle}
        description={labels.futurePurchaseSubtitle}
        icon={Percent}
      >
        <div className="flex min-h-[96px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      </SettingsSectionCard>
    );
  }

  return (
    <SettingsSectionCard
      title={labels.futurePurchaseTitle}
      description={labels.futurePurchaseSubtitle}
      icon={Percent}
      statusLabel={statusLabel}
      statusKind={statusKind(policy.status)}
    >
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {labels.futurePurchaseKeepExisting}
      </p>
      {!coreReady ? (
        <SettingsGatedCallout
          title={labels.futurePurchaseWriterPendingTitle}
          body={labels.futurePurchaseWriterPendingBody}
          statusLabel={labels.futurePurchaseEconomicInactive}
        />
      ) : null}
      {policy.status === "invalid" ? (
        <SettingsGatedCallout
          title={labels.futurePurchaseStatusInvalid}
          body={labels.futurePurchaseInvalidBody}
          statusLabel={labels.futurePurchaseStatusInvalid}
          statusKind="not_allowed"
        />
      ) : null}

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.futurePurchaseModelLegend}
        </legend>
        {FUTURE_PURCHASE_COMMISSION_MODELS.map((model) => {
          const checked = selected === model;
          return (
            <label
              key={model}
              className={`flex cursor-pointer gap-3 rounded-xl border px-3 py-2.5 ${
                checked
                  ? "border-2 border-[#16A34A] bg-white"
                  : "border-[color:var(--aipify-border)] bg-white"
              }`}
            >
              <input
                type="radio"
                name="future-purchase-model"
                className="mt-1"
                checked={checked}
                onChange={() => setSelected(model)}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                  {labels.futurePurchaseModelLabels[model]}
                </span>
                <span className="mt-0.5 block text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.futurePurchaseModelBodies[model]}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {selected ? (
        <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] bg-[#FBF8FF] px-3 py-3">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.futurePurchaseDurationBody}
          </p>
          <label className="flex items-center gap-2 text-sm text-[color:var(--aipify-text-primary)]">
            <input
              type="checkbox"
              checked={durationOpenEnded}
              onChange={(event) => setDurationOpenEnded(event.target.checked)}
            />
            {labels.futurePurchaseDurationOpenEndedLabel}
          </label>
          {!durationOpenEnded ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1 block text-[color:var(--aipify-text-secondary)]">
                  {labels.futurePurchaseDurationValueLabel}
                </span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={durationValue}
                  onChange={(event) => setDurationValue(event.target.value)}
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[color:var(--aipify-text-secondary)]">
                  {labels.futurePurchaseDurationUnitLabel}
                </span>
                <select
                  value={durationUnit}
                  onChange={(event) =>
                    setDurationUnit(
                      event.target.value as FuturePurchaseDurationUnit | "",
                    )
                  }
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2"
                >
                  <option value="">{labels.futurePurchaseDurationNotConfigured}</option>
                  {FUTURE_PURCHASE_DURATION_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {labels.futurePurchaseDurationUnits[unit]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[color:var(--aipify-text-secondary)]">
                  {labels.futurePurchaseDurationStartLabel}
                </span>
                <select
                  value={durationStart}
                  onChange={(event) =>
                    setDurationStart(
                      event.target.value as FuturePurchaseDurationStart | "",
                    )
                  }
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2"
                >
                  <option value="">{labels.futurePurchaseDurationNotConfigured}</option>
                  {FUTURE_PURCHASE_DURATION_STARTS.map((start) => (
                    <option key={start} value={start}>
                      {labels.futurePurchaseDurationStarts[start]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
          {selected === "all_qualifying_purchases" ? (
            <label className="block text-sm">
              <span className="mb-1 block text-[color:var(--aipify-text-secondary)]">
                {labels.futurePurchaseRenewalLabel}
              </span>
              <select
                value={renewalChoice}
                onChange={(event) =>
                  setRenewalChoice(
                    event.target.value as FuturePurchaseRenewalChoice | "",
                  )
                }
                className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2"
              >
                <option value="">{labels.futurePurchaseRenewalNone}</option>
                {FUTURE_PURCHASE_RENEWAL_CHOICES.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice === "renewal_after_configured_rule"
                      ? labels.futurePurchaseRenewalConfigured
                      : labels.futurePurchaseRenewalNone}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.futurePurchaseStatusNotConfigured}
        </p>
      )}

      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {labels.futurePurchaseRatesStayOnProducts}{" "}
        <Link
          href={productsHref}
          className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
        >
          {labels.sellerCommissionTermsProductsLink}
        </Link>
      </p>

      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={saving || !coreReady}
          className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-3 text-sm font-medium text-white disabled:opacity-60"
        >
          {labels.futurePurchaseSaveDraft}
        </button>
        <AipifyStatusBadge
          kind={policy.economicActivation === "activated" ? "completed" : "restricted"}
          label={
            policy.economicActivation === "activated"
              ? labels.futurePurchaseEconomicActive
              : labels.futurePurchaseEconomicInactive
          }
        />
      </div>
    </SettingsSectionCard>
  );
}
