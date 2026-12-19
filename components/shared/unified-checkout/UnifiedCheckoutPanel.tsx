"use client";

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import type { UnifiedCheckoutLabels } from "@/lib/unified-checkout/labels";
import {
  availablePurchaseModels,
  optionsForPurchaseModel,
  resolveSelectedOption,
  type UnifiedCheckoutCustomerFields,
  type UnifiedCheckoutViewModel,
  type UnifiedPurchaseModel,
} from "@/lib/unified-checkout/view-model";

type LanguageOption = { value: string; label: string };

type Props = {
  model: UnifiedCheckoutViewModel;
  labels: UnifiedCheckoutLabels;
  languageOptions?: LanguageOption[];
  loading?: boolean;
  error?: string | null;
  onSelectOptionId: (optionId: string) => void;
  onCustomerFieldsChange?: (patch: Partial<UnifiedCheckoutCustomerFields>) => void;
  onSubmit: () => void;
  /** Optional slot under product header (e.g. custom capacity note). */
  headerExtra?: ReactNode;
  /** Replace default Bestill button (APP terms + CatalogPurchaseButton). */
  submitSlot?: ReactNode;
  /** Free account signup may continue without a company name. Paid checkout keeps company required. */
  companyRequired?: boolean;
};

function productIcon(iconKey: string | null) {
  if (iconKey && iconKey in AIPIFY_PRODUCT_ICONS) {
    return AIPIFY_PRODUCT_ICONS[iconKey as keyof typeof AIPIFY_PRODUCT_ICONS];
  }
  return AIPIFY_PRODUCT_ICONS["product.modules"];
}

function modelTitle(model: UnifiedPurchaseModel, labels: UnifiedCheckoutLabels): string {
  if (model === "subscription") return labels.subscriptionTitle;
  if (model === "one_time") return labels.oneTimeTitle;
  return labels.freeTitle;
}

function modelHint(model: UnifiedPurchaseModel, labels: UnifiedCheckoutLabels): string {
  if (model === "subscription") return labels.subscriptionHint;
  if (model === "one_time") return labels.oneTimeHint;
  return labels.freeHint;
}

export function UnifiedCheckoutPanel({
  model,
  labels,
  languageOptions = [],
  loading = false,
  error = null,
  onSelectOptionId,
  onCustomerFieldsChange,
  onSubmit,
  headerExtra,
  submitSlot,
  companyRequired = true,
}: Props) {
  const selected = resolveSelectedOption(model);
  const models = availablePurchaseModels(model.options);
  const showModelChooser = models.length > 1;
  const selectedModel: UnifiedPurchaseModel | null = selected?.purchaseModel ?? models[0] ?? null;

  function selectPurchaseModel(next: UnifiedPurchaseModel) {
    const first = optionsForPurchaseModel(model.options, next)[0];
    if (first) onSelectOptionId(first.id);
  }

  const canSubmit =
    !loading && (model.orderEnabled || model.allowRegistrationContinue === true);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit();
  }

  const orderLabel = loading
    ? labels.orderPending
    : model.orderEnabled
      ? labels.orderCta
      : labels.continueRegistrationCta;
  const hint =
    selected?.purchaseModel === "free"
      ? labels.freeOrderHint
      : model.orderEnabled
        ? labels.stripeRedirectHint
        : model.orderDisabledReason ?? labels.checkoutClosed;

  return (
    <form
      className="mx-auto w-full max-w-[1180px] rounded-3xl border border-[#E7E8F7] bg-white p-5 shadow-sm sm:p-7 lg:p-8"
      style={{ backgroundImage: "linear-gradient(180deg, #F6F7FF 0%, #FFFFFF 48%)" }}
      onSubmit={handleSubmit}
      noValidate
      data-unified-checkout
      data-context={model.context}
    >
      <div className="grid gap-7 lg:grid-cols-[1.08fr_1fr] lg:gap-8">
        {/* LEFT */}
        <div className="min-w-0 space-y-6">
          <header className="space-y-3">
            <div className="flex items-start gap-3">
              <AipifyIcon icon={productIcon(model.iconKey)} size={32} tone="accent" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--aipify-text-muted,#94A3B8)]">
                  {model.productKindLabel || labels.modulePack}
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--aipify-text-primary,#1E293B)] sm:text-[1.75rem]">
                  {model.productName}
                </h1>
              </div>
            </div>
            {model.description ? (
              <p className="text-sm leading-relaxed text-[var(--aipify-text-secondary,#64748B)]">
                {model.description}
              </p>
            ) : null}
            {model.capacityBadge ? (
              <p className="inline-flex items-center rounded-full bg-[#F0EAFE] px-3 py-1 text-sm font-medium text-[#6D28D9]">
                {model.capacityBadge}
              </p>
            ) : null}
            {model.changePackageHref ? (
              <p>
                <Link
                  href={model.changePackageHref}
                  className="text-sm font-medium text-[#7C3AED] underline-offset-2 hover:underline"
                >
                  {model.changePackageLabel ?? labels.changePackage}
                </Link>
              </p>
            ) : null}
            {headerExtra}
          </header>

          {showModelChooser && selectedModel ? (
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[var(--aipify-text-primary,#1E293B)]">
                {labels.purchaseTypeTitle}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={labels.purchaseTypeTitle}>
                {models.map((purchaseModel) => {
                  const active = purchaseModel === selectedModel;
                  return (
                    <button
                      key={purchaseModel}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => selectPurchaseModel(purchaseModel)}
                      className={`flex min-h-11 items-start gap-3 rounded-2xl border px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDD6FE] ${
                        active
                          ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                          : "border-[var(--aipify-border,#E7E5E4)] bg-white hover:border-[#C4B5FD]"
                      }`}
                    >
                      <span
                        className={`mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full border ${
                          active ? "border-[#7C3AED] bg-[#7C3AED]" : "border-stone-300 bg-white"
                        }`}
                        aria-hidden
                      >
                        {active ? <span className="size-1.5 rounded-full bg-white" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--aipify-text-primary,#1E293B)]">
                          {modelTitle(purchaseModel, labels)}
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--aipify-text-secondary,#64748B)]">
                          {modelHint(purchaseModel, labels)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : selectedModel ? (
            <div className="rounded-2xl border border-[#E7E8F7] bg-white px-4 py-3">
              <p className="text-sm font-semibold text-[var(--aipify-text-primary,#1E293B)]">
                {modelTitle(selectedModel, labels)}
              </p>
              <p className="mt-0.5 text-xs text-[var(--aipify-text-secondary,#64748B)]">
                {modelHint(selectedModel, labels)}
              </p>
            </div>
          ) : null}

          {selectedModel === "subscription" &&
          optionsForPurchaseModel(model.options, "subscription").length > 1 ? (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={labels.subscriptionTitle}
            >
              {optionsForPurchaseModel(model.options, "subscription").map((option) => {
                const active = option.id === selected?.id;
                const periodLabel =
                  option.interval === "year"
                    ? option.cadenceLabel ?? "year"
                    : option.cadenceLabel ?? "month";
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectOptionId(option.id)}
                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDD6FE] ${
                      active
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-[var(--aipify-border,#E7E5E4)] bg-white text-[var(--aipify-text-primary,#1E293B)]"
                    }`}
                  >
                    {option.interval === "year" ? periodLabel : periodLabel}
                    {option.net.formatted ? ` · ${option.net.formatted}` : ""}
                  </button>
                );
              })}
            </div>
          ) : null}

          {model.context === "public" && model.customerFields && onCustomerFieldsChange ? (
            <section className="space-y-3" aria-labelledby="unified-checkout-details">
              <h2
                id="unified-checkout-details"
                className="text-sm font-semibold text-[var(--aipify-text-primary,#1E293B)]"
              >
                {labels.yourDetails}
              </h2>
              <div className="grid gap-3">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--aipify-text-primary,#1E293B)]">
                    {labels.emailLabel}
                    <span aria-hidden>{labels.requiredMark}</span>
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={model.customerFields.email}
                    onChange={(e) => onCustomerFieldsChange({ email: e.target.value })}
                    placeholder={labels.emailPlaceholder}
                    className="box-border h-12 w-full rounded-xl border border-[#E7E8F7] bg-white px-3 text-[var(--aipify-text-primary,#1E293B)] outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#DDD6FE]"
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--aipify-text-primary,#1E293B)]">
                    {labels.websiteLabel}
                  </span>
                  <input
                    type="url"
                    autoComplete="url"
                    value={model.customerFields.website}
                    onChange={(e) => onCustomerFieldsChange({ website: e.target.value })}
                    placeholder={labels.websitePlaceholder}
                    className="box-border h-12 w-full rounded-xl border border-[#E7E8F7] bg-white px-3 text-[var(--aipify-text-primary,#1E293B)] outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#DDD6FE]"
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--aipify-text-primary,#1E293B)]">
                    {labels.companyLabel}
                    {companyRequired ? <span aria-hidden>{labels.requiredMark}</span> : null}
                  </span>
                  <input
                    type="text"
                    autoComplete="organization"
                    value={model.customerFields.company}
                    onChange={(e) => onCustomerFieldsChange({ company: e.target.value })}
                    placeholder={labels.companyPlaceholder}
                    className="box-border h-12 w-full rounded-xl border border-[#E7E8F7] bg-white px-3 text-[var(--aipify-text-primary,#1E293B)] outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#DDD6FE]"
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--aipify-text-primary,#1E293B)]">
                    {labels.languageLabel}
                  </span>
                  <select
                    value={model.customerFields.language}
                    onChange={(e) => onCustomerFieldsChange({ language: e.target.value })}
                    className="box-border h-12 w-full appearance-none rounded-xl border border-[#E7E8F7] bg-white bg-[length:16px_16px] bg-[right_14px_center] bg-no-repeat px-3 pr-11 text-[var(--aipify-text-primary,#1E293B)] outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#DDD6FE]"
                    style={{
                      backgroundImage:
                        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23737B9A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")",
                    }}
                  >
                    {languageOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          ) : null}

          {model.context === "app" && model.organizationSummary ? (
            <p className="rounded-2xl border border-[#E7E8F7] bg-white px-4 py-3 text-sm text-[var(--aipify-text-secondary,#64748B)]">
              {labels.orderForOrganization.replace(
                "{company}",
                model.organizationSummary.companyName || model.organizationSummary.workspaceLabel,
              )}
            </p>
          ) : null}

          {model.context === "app" && model.benefits.length > 0 ? (
            <BenefitsBlock labels={labels} benefits={model.benefits} />
          ) : null}
        </div>

        {/* RIGHT */}
        <aside className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-[#E9E2FF] bg-[#F7F4FF] p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.next"]} size={24} tone="accent" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--aipify-text-primary,#1E293B)]">
                  {labels.priceOverview}
                </p>
                <p className="truncate text-xs text-[var(--aipify-text-secondary,#64748B)]">
                  {model.productName}
                  {model.capacityBadge ? ` – ${model.capacityBadge}` : ""}
                </p>
              </div>
            </div>

            {selected ? (
              <PriceCard
                labels={labels}
                option={selected}
                selected
                onSelect={() => onSelectOptionId(selected.id)}
              />
            ) : (
              <p className="text-sm text-[var(--aipify-text-muted,#94A3B8)]" role="status">
                {labels.priceUnavailable}
              </p>
            )}

            {selectedModel &&
            optionsForPurchaseModel(model.options, selectedModel).filter((o) => o.id !== selected?.id)
              .length > 0 ? (
              <div className="mt-3 space-y-2">
                {optionsForPurchaseModel(model.options, selectedModel)
                  .filter((o) => o.id !== selected?.id)
                  .map((option) => (
                    <PriceCard
                      key={option.id}
                      labels={labels}
                      option={option}
                      selected={false}
                      onSelect={() => onSelectOptionId(option.id)}
                    />
                  ))}
              </div>
            ) : null}
          </div>

          {model.context === "public" && model.benefits.length > 0 ? (
            <BenefitsBlock labels={labels} benefits={model.benefits} />
          ) : null}

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {error}
            </p>
          ) : null}

          {submitSlot ? (
            submitSlot
          ) : (
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#7C3AED,#6366F1)] px-5 text-base font-semibold text-white shadow-sm transition hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDD6FE] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AipifyIcon icon={AIPIFY_APP_ICONS["sales.commerce"]} size={20} className="text-white" />
              {orderLabel}
            </button>
          )}
          <p className="text-center text-xs leading-relaxed text-[var(--aipify-text-secondary,#64748B)]">
            {hint}
          </p>
        </aside>
      </div>
    </form>
  );
}

function BenefitsBlock({
  labels,
  benefits,
}: {
  labels: UnifiedCheckoutLabels;
  benefits: UnifiedCheckoutViewModel["benefits"];
}) {
  return (
    <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
      <p className="text-sm font-semibold text-emerald-900">{labels.includedTitle}</p>
      <ul className="mt-2 space-y-1.5">
        {benefits.map((benefit) => (
          <li key={benefit.id} className="flex gap-2 text-sm text-emerald-950">
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} size={16} tone="success" className="mt-0.5 shrink-0" />
            <span>{benefit.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PriceCard({
  labels,
  option,
  selected,
  onSelect,
}: {
  labels: UnifiedCheckoutLabels;
  option: NonNullable<ReturnType<typeof resolveSelectedOption>>;
  selected: boolean;
  onSelect: () => void;
}) {
  const taxPending = option.taxStatus === "pending_customer_details" || option.taxStatus === "unavailable";
  const totalFormatted =
    option.taxStatus === "verified" || option.taxStatus === "not_applicable"
      ? option.gross.formatted
      : option.taxBehavior === "inclusive"
        ? option.gross.formatted ?? option.net.formatted
        : null;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border bg-white px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDD6FE] ${
        selected
          ? "border-emerald-600 ring-1 ring-emerald-600"
          : "border-[var(--aipify-border,#E7E5E4)] opacity-90 hover:border-[#C4B5FD]"
      }`}
      aria-pressed={selected}
    >
      <div className="space-y-2 text-sm">
        <div className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-2">
          <span className="text-[var(--aipify-text-secondary,#64748B)]">{labels.priceExTax}</span>
          <span className="font-medium tabular-nums text-[var(--aipify-text-primary,#1E293B)]">
            {option.net.formatted ?? labels.priceUnavailable}
            {option.cadenceLabel ? (
              <span className="ml-1 text-xs font-normal text-[var(--aipify-text-muted,#94A3B8)]">
                {option.cadenceLabel}
              </span>
            ) : null}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-2">
          <span className="text-[var(--aipify-text-secondary,#64748B)]">
            {option.tax.rateLabel ? `${labels.taxLine} (${option.tax.rateLabel})` : labels.taxLine}
          </span>
          <span className="max-w-[55%] text-right text-xs tabular-nums text-[var(--aipify-text-secondary,#64748B)] sm:text-sm">
            {taxPending
              ? labels.taxPending
              : option.tax.formatted ?? (option.taxStatus === "not_applicable" ? "—" : labels.taxPending)}
          </span>
        </div>
        <div
          className={`flex items-baseline justify-between gap-3 rounded-xl px-3 py-2 ${
            selected ? "bg-[#F0EAFE]" : "bg-[#F6F7FF]"
          }`}
        >
          <span className="font-semibold text-[var(--aipify-text-primary,#1E293B)]">
            {taxPending && option.taxBehavior !== "inclusive" ? labels.totalPending : labels.totalInclTax}
          </span>
          <span
            className={`text-base font-bold tabular-nums ${
              selected ? "text-[#6D28D9]" : "text-[var(--aipify-text-primary,#1E293B)]"
            }`}
          >
            {totalFormatted ?? labels.totalPending}
          </span>
        </div>
      </div>
    </button>
  );
}
