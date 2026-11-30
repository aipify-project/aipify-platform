"use client";

import { useMemo, useState } from "react";
import type { AdminCommercialProvisionPlan } from "@/lib/app-commerce/admin-commercial-provisioning";
import type { AdminCommercialProvisionProductKey } from "@/lib/app-commerce/admin-commercial-provisioning";
import type { CommercialEntitlementProvisionLabels } from "@/lib/app-commerce/admin-commercial-provisioning-labels";

export type { CommercialEntitlementProvisionLabels };

type Props = {
  customerId: string;
  labels: CommercialEntitlementProvisionLabels;
};

/** Design Pack remains Agent 2 site-scoped — not selectable for org-level grant. */
const BLOCKED_PRODUCT_KEYS = new Set<AdminCommercialProvisionProductKey>(["design_pack"]);

type DurationKey = "14" | "30" | "90" | "365" | "lifetime";

const PRODUCT_TILES: {
  key: AdminCommercialProvisionProductKey;
  labelKey: keyof CommercialEntitlementProvisionLabels;
}[] = [
  { key: "kompis_web", labelKey: "productKompisWeb" },
  { key: "kompis_bedrift", labelKey: "productKompisBedrift" },
  { key: "sales_partner_commercial", labelKey: "productSalesPartner" },
  { key: "design_pack", labelKey: "productDesignPack" },
];

function expiresAtForDuration(duration: DurationKey): string | null {
  if (duration === "lifetime") return null;
  const days = Number(duration);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() + days);
  return end.toISOString();
}

const tileClass = (selected: boolean, disabled = false) =>
  `rounded-xl border px-3 py-3 text-left text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
    disabled
      ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
      : selected
        ? "border-emerald-600 bg-emerald-50/80 text-slate-900 ring-1 ring-emerald-600"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
  }`;

function capacityUnitForProduct(
  productKey: AdminCommercialProvisionProductKey,
  labels: CommercialEntitlementProvisionLabels,
): string {
  if (productKey === "kompis_web" || productKey === "design_pack") {
    return labels.capacityUnitSites;
  }
  if (productKey === "sales_partner_commercial") {
    return labels.capacityUnitSeats;
  }
  return labels.capacityUnitGeneric;
}

function durationLabel(
  duration: DurationKey,
  labels: CommercialEntitlementProvisionLabels,
): string {
  switch (duration) {
    case "14":
      return labels.duration14;
    case "30":
      return labels.duration30;
    case "90":
      return labels.duration90;
    case "365":
      return labels.duration365;
    case "lifetime":
      return labels.durationLifetime;
  }
}

function productLabel(
  productKey: AdminCommercialProvisionProductKey,
  labels: CommercialEntitlementProvisionLabels,
): string {
  const tile = PRODUCT_TILES.find((t) => t.key === productKey);
  return tile ? String(labels[tile.labelKey]) : productKey;
}

/**
 * Shared Platform Admin commercial entitlement prepare UI ("Tildel produktlisens").
 * Execute is intentionally locked — Core RPCs + owner YES required.
 * Free administrative grant = 0 NOK (not Stripe / not revenue).
 */
export function PlatformCommercialEntitlementProvisionPanel({
  customerId,
  labels,
}: Props) {
  const [productKey, setProductKey] =
    useState<AdminCommercialProvisionProductKey>("kompis_web");
  const [duration, setDuration] = useState<DurationKey>("30");
  const [capacity, setCapacity] = useState("1");
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState<AdminCommercialProvisionPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const lifetime = duration === "lifetime";
  const expiresAtIso = useMemo(() => expiresAtForDuration(duration), [duration]);
  const capacityUnit = capacityUnitForProduct(productKey, labels);
  const planLabel =
    productKey === "sales_partner_commercial"
      ? labels.planNotApplicable
      : labels.planStandard;

  async function onPrepare() {
    setRunning(true);
    setError(null);
    setPlan(null);
    try {
      const response = await fetch("/api/platform-portal/commercial-entitlement/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customerId,
          productKey,
          licenseType: lifetime ? "lifetime" : "admin_manual",
          capacity: capacity.trim() === "" ? null : Number(capacity),
          lifetime,
          expiresAtIso,
          reason,
          idempotencyKey: `admin-commercial:${customerId}:${productKey}:${Date.now()}`,
          confirmation: true,
        }),
      });
      const body = (await response.json()) as AdminCommercialProvisionPlan & {
        error?: string;
        code?: string;
      };
      if (!response.ok) {
        setError(body.code || body.error || "prepare_failed");
        return;
      }
      if (!body?.dryRun) {
        setError("invalid_plan");
        return;
      }
      setPlan(body);
    } catch {
      setError("prepare_failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header>
        <h2 className="text-lg font-semibold text-slate-900">{labels.assignTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{labels.subtitle}</p>
        <p className="mt-2 text-xs text-slate-500">{labels.freeGrantNote}</p>
      </header>

      <div>
        <p className="text-sm font-medium text-slate-800">{labels.productsHeading}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {PRODUCT_TILES.map((tile) => {
            const blocked = BLOCKED_PRODUCT_KEYS.has(tile.key);
            const selected = !blocked && productKey === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                className={tileClass(selected, blocked)}
                aria-pressed={selected}
                aria-disabled={blocked}
                disabled={blocked}
                title={blocked ? labels.designPackBlocked : undefined}
                onClick={() => {
                  if (blocked) return;
                  setProductKey(tile.key);
                  setPlan(null);
                }}
              >
                <span
                  className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#7C3AED]/10 text-[11px] font-semibold text-[#7C3AED]"
                  aria-hidden
                >
                  {selected ? "✓" : "◆"}
                </span>
                <span className="align-middle">{labels[tile.labelKey]}</span>
                {blocked ? (
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    {labels.designPackBlocked}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-800">{labels.durationHeading}</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {(
            [
              ["14", labels.duration14],
              ["30", labels.duration30],
              ["90", labels.duration90],
              ["365", labels.duration365],
              ["lifetime", labels.durationLifetime],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={tileClass(duration === key)}
              aria-pressed={duration === key}
              onClick={() => {
                setDuration(key);
                setPlan(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-700">
          {labels.planHeading}
          <input
            className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700"
            value={planLabel}
            readOnly
            aria-readonly="true"
          />
        </label>
        <label className="text-sm text-slate-700">
          {labels.capacity} ({capacityUnit})
          <input
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={capacity}
            onChange={(e) => {
              setCapacity(e.target.value);
              setPlan(null);
            }}
            inputMode="numeric"
          />
        </label>
        <label className="text-sm text-slate-700 sm:col-span-2">
          {labels.reason}
          <textarea
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setPlan(null);
            }}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-md bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={running || reason.trim().length < 8}
          onClick={() => void onPrepare()}
        >
          {running ? labels.preparing : labels.prepare}
        </button>
        <p className="text-xs text-amber-800">{labels.executeLocked}</p>
      </div>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      {plan ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-sm text-slate-800">
          <p className="font-semibold text-slate-900">{labels.confirmationHeading}</p>
          <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationProduct}
              </dt>
              <dd>{productLabel(productKey, labels)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.planHeading}
              </dt>
              <dd>{planLabel}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationDuration}
              </dt>
              <dd>{durationLabel(duration, labels)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationCapacity}
              </dt>
              <dd>
                {capacity.trim() || "—"} {capacityUnit}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationExpiry}
              </dt>
              <dd>
                {lifetime
                  ? labels.durationLifetime
                  : expiresAtIso
                    ? new Date(expiresAtIso).toISOString().slice(0, 10)
                    : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationAmount}
              </dt>
              <dd>{labels.confirmationAmountZero}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                {labels.confirmationReason}
              </dt>
              <dd className="whitespace-pre-wrap">{reason.trim()}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-slate-500">{labels.previewHeading}</p>
        </div>
      ) : null}
    </section>
  );
}
