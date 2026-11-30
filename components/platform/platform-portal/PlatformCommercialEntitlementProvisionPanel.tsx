"use client";

import { useState } from "react";
import type { AdminCommercialProvisionPlan } from "@/lib/app-commerce/admin-commercial-provisioning";
import { ADMIN_COMMERCIAL_PROVISION_PRODUCTS } from "@/lib/app-commerce/admin-commercial-provisioning";
import type { CommercialEntitlementProvisionLabels } from "@/lib/app-commerce/admin-commercial-provisioning-labels";

export type { CommercialEntitlementProvisionLabels };

type Props = {
  customerId: string;
  labels: CommercialEntitlementProvisionLabels;
};

/**
 * Shared Platform Admin commercial entitlement prepare UI.
 * Execute is intentionally locked — Core RPCs + owner YES required.
 */
export function PlatformCommercialEntitlementProvisionPanel({
  customerId,
  labels,
}: Props) {
  const [productKey, setProductKey] =
    useState<(typeof ADMIN_COMMERCIAL_PROVISION_PRODUCTS)[number]>("kompis_web");
  const [licenseType, setLicenseType] = useState("admin_manual");
  const [capacity, setCapacity] = useState("1");
  const [lifetime, setLifetime] = useState(false);
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState<AdminCommercialProvisionPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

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
          licenseType,
          capacity: capacity.trim() === "" ? null : Number(capacity),
          lifetime,
          expiresAtIso: null,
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
        <h2 className="text-lg font-semibold text-slate-900">{labels.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{labels.subtitle}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-700">
          {labels.product}
          <select
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={productKey}
            onChange={(e) =>
              setProductKey(e.target.value as (typeof ADMIN_COMMERCIAL_PROVISION_PRODUCTS)[number])
            }
          >
            {ADMIN_COMMERCIAL_PROVISION_PRODUCTS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-700">
          {labels.licenseType}
          <select
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value)}
          >
            <option value="admin_manual">admin_manual</option>
            <option value="subscription">subscription</option>
            <option value="lifetime">lifetime</option>
            <option value="extra_site_capacity">extra_site_capacity</option>
            <option value="trial">trial</option>
          </select>
        </label>
        <label className="text-sm text-slate-700">
          {labels.capacity}
          <input
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            inputMode="numeric"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:mt-7">
          <input
            type="checkbox"
            checked={lifetime}
            onChange={(e) => setLifetime(e.target.checked)}
          />
          {labels.lifetime}
        </label>
        <label className="text-sm text-slate-700 sm:col-span-2">
          {labels.reason}
          <textarea
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-md bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={running}
          onClick={() => void onPrepare()}
        >
          {running ? labels.preparing : labels.prepare}
        </button>
        <span className="text-sm text-slate-500">{labels.executeLocked}</span>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {plan ? (
        <pre className="overflow-auto rounded-md bg-slate-50 p-3 text-xs text-slate-800">
          {JSON.stringify(
            {
              productKey: plan.productKey,
              licenseType: plan.licenseType,
              capacity: plan.capacity,
              lifetime: plan.lifetime,
              planeAction: plan.planeAction,
              executeBlockedReasons: plan.executeBlockedReasons,
              createsRevenue: plan.createsRevenue,
              createsStripeArtifacts: plan.createsStripeArtifacts,
            },
            null,
            2,
          )}
        </pre>
      ) : null}
    </section>
  );
}
