"use client";

import { CatalogPurchaseButton } from "@/components/app/catalog/CatalogPurchaseButton";
import { UnifiedCheckoutPanel } from "@/components/shared/unified-checkout";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { buildAppCatalogCheckoutModel } from "@/lib/unified-checkout/app-catalog-checkout-model";
import { UNIFIED_CHECKOUT_LABELS_EN } from "@/lib/unified-checkout/labels";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";

type CatalogPurchaseModalProps = {
  open: boolean;
  onClose: () => void;
  product: CatalogProduct;
  title: string;
  description: string | null;
  labels: CustomerCatalogLabels;
  locale: string;
  initialInterval: CatalogInterval | null;
  organizationName?: string | null;
  quantity?: number;
};

export function CatalogPurchaseModal({
  open,
  onClose,
  product,
  title,
  description,
  labels,
  locale,
  initialInterval,
  organizationName = null,
  quantity = 1,
}: CatalogPurchaseModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const purchasablePrices = product.prices.filter((price) => Boolean(price.offerId));
  const [selectedOfferId, setSelectedOfferId] = useState<string>(() => {
    const preferred =
      (initialInterval
        ? purchasablePrices.find((price) => price.interval === initialInterval)
        : null) ??
      purchasablePrices.find((price) => price.interval === "one_time") ??
      purchasablePrices.find((price) => price.interval === "month") ??
      purchasablePrices[0] ??
      null;
    return preferred?.offerId ?? "";
  });
  const [accepted, setAccepted] = useState(false);

  const checkoutLabels = useMemo(() => {
    const base = UNIFIED_CHECKOUT_LABELS_EN;
    return {
      ...base,
      orderCta: labels.continueToPayment || base.orderCta,
      orderPending: labels.purchasePending || base.orderPending,
      checkoutClosed: labels.purchaseClosed || base.checkoutClosed,
      priceUnavailable: labels.priceUnavailable || base.priceUnavailable,
      includedTitle: labels.includedHeading || base.includedTitle,
      oneTimeTitle: labels.oneTime || base.oneTimeTitle,
      subscriptionTitle: labels.monthly || base.subscriptionTitle,
    };
  }, [labels]);

  const model = useMemo(
    () =>
      buildAppCatalogCheckoutModel({
        product,
        title,
        description,
        labels,
        checkoutLabels,
        locale,
        selectedOfferId: selectedOfferId || null,
        organizationName,
      }),
    [product, title, description, labels, checkoutLabels, locale, selectedOfferId, organizationName],
  );

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const root = dialogRef.current;
    const focusable = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute("disabled"));
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    root.addEventListener("keydown", onTab);
    return () => root.removeEventListener("keydown", onTab);
  }, [open]);

  if (!open) return null;

  const selected =
    purchasablePrices.find((price) => price.offerId === selectedOfferId) ?? purchasablePrices[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <button
        type="button"
        aria-label={labels.closePurchase}
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[100dvh] w-full max-w-[1180px] flex-col overflow-hidden rounded-t-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] shadow-[var(--app-shadow-card)] sm:max-h-[92vh] sm:rounded-[var(--app-radius-lg)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.purchaseDialogTitle}
            </p>
            <h2 id={titleId} className="mt-0.5 truncate text-lg font-semibold text-[var(--app-text)]">
              {title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--app-radius-md)] text-[var(--app-text-muted)] hover:bg-[var(--app-soft-surface)] hover:text-[var(--app-text)] ${AppPremiumShell.focusRing}`}
            aria-label={labels.closePurchase}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4">
          <UnifiedCheckoutPanel
            model={model}
            labels={checkoutLabels}
            onSelectOptionId={setSelectedOfferId}
            onSubmit={() => undefined}
            submitSlot={
              <div className="space-y-3">
                <label className="flex items-start gap-2 text-sm text-[var(--app-text)]">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 rounded border-[var(--app-border)]"
                    checked={accepted}
                    onChange={(event) => setAccepted(event.target.checked)}
                  />
                  <span>
                    {labels.acceptTerms}{" "}
                    <Link
                      href="/legal/terms"
                      className="font-medium text-[var(--app-primary)] underline-offset-2 hover:underline"
                    >
                      {labels.termsLinkLabel}
                    </Link>
                  </span>
                </label>
                {selected?.offerId && accepted && model.orderEnabled ? (
                  <CatalogPurchaseButton
                    offerId={selected.offerId}
                    label={labels.continueToPayment}
                    pendingLabel={labels.purchasePending}
                    errorLabel={labels.purchaseError}
                    quantity={quantity}
                  />
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7C3AED,#6366F1)] px-5 text-base font-semibold text-white opacity-50"
                  >
                    {labels.continueToPayment}
                  </button>
                )}
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
}
