"use client";

import { useEffect, useMemo, useState } from "react";
import type { AdminCommercialProvisionPlan } from "@/lib/app-commerce/admin-commercial-provisioning";
import type { AdminGrantCatalogProduct } from "@/lib/app-commerce/admin-grant-from-registry";
import type { CommercialEntitlementProvisionLabels } from "@/lib/app-commerce/admin-commercial-provisioning-labels";

export type { CommercialEntitlementProvisionLabels };

type SiteOption = {
  id: string;
  hostname: string;
  installId: string | null;
};

type Props = {
  customerId: string;
  labels: CommercialEntitlementProvisionLabels;
  locale?: string;
  /** Customer websites/installs for Design Pack site-scoped grants. */
  sites?: SiteOption[];
};

type DurationKey = "14" | "30" | "90" | "365" | "lifetime";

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

function eligibilityLabel(
  status: AdminGrantCatalogProduct["eligibility"]["status"],
  labels: CommercialEntitlementProvisionLabels,
): string {
  switch (status) {
    case "grantable":
      return labels.statusGrantable;
    case "site_scoped":
      return labels.statusSiteScoped;
    case "dependency_required":
      return labels.statusDependency;
    case "core_extension_required":
      return labels.statusCoreExtension;
    case "not_applicable":
      return labels.statusNotApplicable;
  }
}

function capacityUnitLabel(
  unit: string | null | undefined,
  labels: CommercialEntitlementProvisionLabels,
): string {
  switch (unit) {
    case "sites":
      return labels.capacityUnitSites;
    case "sellers":
    case "seats":
      return labels.capacityUnitSeats;
    case "employees":
      return labels.capacityUnitEmployees;
    case "faq_entries":
    case "products":
    case "gb":
    case "objects":
      return unit;
    default:
      return unit || labels.capacityUnitGeneric;
  }
}

/**
 * Shared Platform Admin commercial entitlement UI ("Assign product license").
 * Products come from Canonical Product Registry via /catalog — no local product array.
 */
export function PlatformCommercialEntitlementProvisionPanel({
  customerId,
  labels,
  locale = "en",
  sites = [],
}: Props) {
  const [products, setProducts] = useState<AdminGrantCatalogProduct[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [productKey, setProductKey] = useState<string>("");
  const [planKey, setPlanKey] = useState<string>("");
  const [duration, setDuration] = useState<DurationKey>("30");
  const [capacity, setCapacity] = useState("");
  const [reason, setReason] = useState("");
  const [installationId, setInstallationId] = useState("");
  const [plan, setPlan] = useState<AdminCommercialProvisionPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const selected = products.find((p) => p.productKey === productKey) ?? null;
  const grantable = selected?.eligibility.status === "grantable";
  const siteScoped = selected?.eligibility.status === "site_scoped";
  const formActive = grantable || siteScoped;
  const siteOptions = sites.filter((s) => Boolean(s.installId));
  const selectedPlan =
    selected?.plans.find((p) => p.planKey === planKey) ?? selected?.plans[0] ?? null;

  const lifetime = duration === "lifetime";
  const expiresAtIso = useMemo(() => expiresAtForDuration(duration), [duration]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const response = await fetch(
          `/api/platform-portal/commercial-entitlement/catalog?locale=${encodeURIComponent(locale)}`,
          { cache: "no-store" },
        );
        const body = (await response.json()) as {
          products?: AdminGrantCatalogProduct[];
          code?: string;
          error?: string;
        };
        if (!response.ok) {
          if (!cancelled) setCatalogError(body.code || body.error || "catalog_unavailable");
          return;
        }
        const list = Array.isArray(body.products) ? body.products.filter((p) => !p.synthetic) : [];
        if (!cancelled) {
          setProducts(list);
          const firstGrantable = list.find((p) => p.eligibility.status === "grantable");
          const initial = firstGrantable ?? list[0] ?? null;
          if (initial) {
            setProductKey(initial.productKey);
            const firstPlan = initial.plans[0];
            setPlanKey(firstPlan?.planKey ?? "");
            setCapacity(
              firstPlan?.capacity != null && !firstPlan.capacityEditable
                ? String(firstPlan.capacity)
                : firstPlan?.capacity != null
                  ? String(firstPlan.capacity)
                  : "",
            );
          }
        }
      } catch {
        if (!cancelled) setCatalogError("catalog_unavailable");
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  function selectProduct(next: AdminGrantCatalogProduct) {
    setProductKey(next.productKey);
    const firstPlan = next.plans[0];
    setPlanKey(firstPlan?.planKey ?? "");
    setCapacity(
      firstPlan?.capacity != null ? String(firstPlan.capacity) : "",
    );
    setPlan(null);
    setSuccess(null);
    setError(null);
  }

  function selectPlanOption(nextPlanKey: string) {
    setPlanKey(nextPlanKey);
    const opt = selected?.plans.find((p) => p.planKey === nextPlanKey);
    if (opt?.capacity != null && !opt.capacityEditable) {
      setCapacity(String(opt.capacity));
    }
    setPlan(null);
    setSuccess(null);
  }

  /**
   * Single authorization: Assign license validates then persists.
   * No separate Preview step and no second activation click.
   */
  async function onAssignLicense() {
    if (!formActive || reason.trim().length < 8 || !planKey) return;
    if (siteScoped && !installationId) {
      setError("installation_required");
      return;
    }
    setRunning(true);
    setError(null);
    setSuccess(null);
    const key = `admin-commercial:${customerId}:${productKey}:${Date.now()}`;
    setIdempotencyKey(key);
    try {
      const prepareResponse = await fetch("/api/platform-portal/commercial-entitlement/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customerId,
          productKey,
          planKey,
          licenseType: lifetime ? "lifetime" : "admin_manual",
          capacity: capacity.trim() === "" ? null : Number(capacity),
          lifetime,
          expiresAtIso,
          reason,
          idempotencyKey: key,
          confirmation: true,
          installationId: siteScoped ? installationId : null,
        }),
      });
      const prepared = (await prepareResponse.json()) as AdminCommercialProvisionPlan & {
        error?: string;
        code?: string;
      };
      if (!prepareResponse.ok) {
        setError(prepared.code || prepared.error || "prepare_failed");
        return;
      }
      if (!prepared?.dryRun || !prepared.executeEnabled) {
        setError(prepared.executeBlockedReasons?.[0] || "execute_blocked");
        setPlan(prepared.dryRun ? prepared : null);
        return;
      }
      setPlan(prepared);

      const executeResponse = await fetch("/api/platform-portal/commercial-entitlement/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customerId,
          productKey: prepared.productKey,
          planKey: prepared.planKey,
          licenseType: prepared.licenseType,
          capacity: prepared.capacity,
          lifetime: prepared.lifetime,
          expiresAtIso: prepared.expiresAtIso,
          reason: prepared.reason,
          idempotencyKey: prepared.idempotencyKey || key,
          confirmation: true,
          installationId: prepared.installationId ?? (siteScoped ? installationId : null),
        }),
      });
      const executed = (await executeResponse.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        message?: string;
      };
      if (!executeResponse.ok || executed.ok !== true) {
        setError(executed.code || executed.error || executed.message || "execute_failed");
        return;
      }
      setSuccess(labels.successGranted);
      setPlan(null);
      // Refresh customer detail / Product Layers / Bedrift status from Core.
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("aipify:platform-customer-license-changed", {
            detail: { customerId, productKey: prepared.productKey },
          }),
        );
      }
    } catch {
      setError("execute_failed");
    } finally {
      setRunning(false);
    }
  }

  async function onRevoke() {
    if (!formActive || reason.trim().length < 8) return;
    setRunning(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/platform-portal/commercial-entitlement/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customerId,
          productKey,
          reason,
          idempotencyKey: `admin-revoke:${customerId}:${productKey}:${Date.now()}`,
          confirmation: true,
        }),
      });
      const body = (await response.json()) as { ok?: boolean; code?: string; error?: string };
      if (!response.ok || body.ok !== true) {
        setError(body.code || body.error || "revoke_failed");
        return;
      }
      setSuccess(labels.successRevoked);
      setPlan(null);
    } catch {
      setError("revoke_failed");
    } finally {
      setRunning(false);
    }
  }

  if (catalogLoading) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm text-slate-600">{labels.catalogLoading}</p>
      </section>
    );
  }

  if (catalogError || products.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm text-rose-700">{labels.catalogUnavailable}</p>
      </section>
    );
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
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const canSelect =
              product.eligibility.status === "grantable" ||
              product.eligibility.status === "site_scoped";
            const selectedTile = productKey === product.productKey;
            return (
              <button
                key={product.productKey}
                type="button"
                disabled={!canSelect}
                className={tileClass(selectedTile, !canSelect)}
                aria-pressed={selectedTile}
                onClick={() => {
                  if (!canSelect) return;
                  selectProduct(product);
                  setInstallationId("");
                }}
              >
                <span className="flex items-start gap-2">
                  {product.logoSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.logoSrc}
                      alt=""
                      className="mt-0.5 h-8 w-8 rounded-md object-contain"
                    />
                  ) : (
                    <span
                      className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#F0EAFE] text-xs font-semibold text-[#7C3AED]"
                      aria-hidden
                    >
                      {product.letter}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{product.title}</span>
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {eligibilityLabel(product.eligibility.status, labels)}
                    </span>
                    {product.dependsOnProductKeys.length > 0 ? (
                      <span className="mt-0.5 block text-xs font-normal text-slate-400">
                        {labels.dependsOn}: {product.dependsOnProductKeys.join(", ")}
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected && !formActive ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm text-amber-900">
          {eligibilityLabel(selected.eligibility.status, labels)}
          {selected.eligibility.reasonCode ? ` (${selected.eligibility.reasonCode})` : ""}
        </p>
      ) : null}

      {formActive ? (
        <>
          {siteScoped ? (
            <div>
              <p className="text-sm font-medium text-slate-800">{labels.statusSiteScoped}</p>
              <p className="mt-1 text-xs text-slate-500">{labels.dependsOn}: kompis_web</p>
              {siteOptions.length === 0 ? (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm text-amber-900">
                  {labels.statusSiteScoped}
                </p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {siteOptions.map((site) => (
                    <button
                      key={site.id}
                      type="button"
                      className={tileClass(installationId === site.installId)}
                      aria-pressed={installationId === site.installId}
                      onClick={() => setInstallationId(site.installId ?? "")}
                    >
                      <span className="block truncate">{site.hostname}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
          <div>
            <p className="text-sm font-medium text-slate-800">{labels.planHeading}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(selected?.plans ?? []).map((opt) => (
                <button
                  key={opt.planKey}
                  type="button"
                  className={tileClass(planKey === opt.planKey)}
                  aria-pressed={planKey === opt.planKey}
                  onClick={() => selectPlanOption(opt.planKey)}
                >
                  <span className="block">{opt.label}</span>
                  {opt.capacity != null ? (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {opt.capacity} {capacityUnitLabel(opt.capacityUnit, labels)}
                    </span>
                  ) : (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {labels.selectPlan}
                    </span>
                  )}
                </button>
              ))}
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
              {labels.capacity} ({capacityUnitLabel(selectedPlan?.capacityUnit, labels)})
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 disabled:bg-slate-50"
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                  setPlan(null);
                }}
                inputMode="numeric"
                disabled={selectedPlan != null && !selectedPlan.capacityEditable && !selectedPlan.customCapacity}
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

          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-sm text-slate-800">
            <p className="font-semibold text-slate-900">{labels.confirmationHeading}</p>
            <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                  {labels.confirmationProduct}
                </dt>
                <dd>{selected?.title ?? productKey}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">
                  {labels.confirmationPlan}
                </dt>
                <dd>{selectedPlan?.label ?? planKey}</dd>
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
                  {capacity.trim() ||
                    (selectedPlan?.capacity != null ? String(selectedPlan.capacity) : "0")}{" "}
                  {capacityUnitLabel(selectedPlan?.capacityUnit, labels)}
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
                <dd className="whitespace-pre-wrap">{reason.trim() || "—"}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-slate-500">{labels.previewHeading}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="rounded-md bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              disabled={
                running ||
                reason.trim().length < 8 ||
                !planKey ||
                (siteScoped && !installationId)
              }
              onClick={() => void onAssignLicense()}
            >
              {running ? labels.confirming : labels.confirmActivate}
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              disabled={running || reason.trim().length < 8}
              onClick={() => void onRevoke()}
            >
              {running ? labels.revoking : labels.revoke}
            </button>
          </div>
        </>
      ) : null}

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {success ? <p className="text-sm text-emerald-700">{success}</p> : null}
    </section>
  );
}
