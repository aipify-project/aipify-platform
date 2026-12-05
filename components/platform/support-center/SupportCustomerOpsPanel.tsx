"use client";

import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  History,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { CustomerOpsPanelModel } from "@/lib/platform-portal/support-center/v2";
import type { SupportCenterLabels } from "./support-center-labels";
import { secondaryButtonClass } from "./support-center-ui";

type Props = {
  labels: SupportCenterLabels;
  model: CustomerOpsPanelModel;
  onOpenWebsite?: (domain: string) => void;
  onSecureAccess?: () => void;
};

const ACTION_ICONS = {
  view_public_embed: Eye,
  copy_public_embed: Copy,
  verify_installation: RefreshCw,
  open_website: ExternalLink,
  secure_access: ShieldCheck,
  installation_history: History,
} as const;

export default function SupportCustomerOpsPanel({
  labels,
  model,
  onOpenWebsite,
  onSecureAccess,
}: Props) {
  const v2 = labels.v2;
  if (!model.access.ok) {
    return (
      <aside className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-4">
        <div className="flex items-start gap-2">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--aipify-text-secondary)]" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[color:var(--aipify-text)]">
              {v2.opsTitle}
            </h3>
            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
              {model.access.message}
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const paidServiceLabel =
    model.paidServiceStatusCode === "catalog_prepared_not_published"
      ? v2.paidServiceCatalogPrepared
      : model.paidServiceStatusCode;

  return (
    <aside className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-4">
      <header className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
          {v2.customerInfo}
        </p>
        <h3 className="mt-1 break-words text-base font-semibold text-[color:var(--aipify-text)]">
          {model.customerName}
        </h3>
        {model.compactAccountContext ? (
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {v2.opsAccountNote}
          </p>
        ) : null}
      </header>

      <dl className="grid gap-3 text-sm">
        <div className="min-w-0">
          <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
            {labels.product}
          </dt>
          <dd className="mt-1 flex min-w-0 items-center gap-2 text-[color:var(--aipify-text)]">
            <Package className="h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{model.productLabel}</span>
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
            {v2.domain}
          </dt>
          <dd className="mt-1 break-words text-[color:var(--aipify-text)]">
            {model.domainLabel ?? v2.domainUnavailable}
          </dd>
        </div>
        {!model.compactAccountContext ? (
          <>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
                {v2.licenseStatus}
              </dt>
              <dd className="mt-1 break-words text-[color:var(--aipify-text)]">
                {model.licenseStatusLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
                {v2.installationStatus}
              </dt>
              <dd className="mt-1 break-words text-[color:var(--aipify-text)]">
                {model.installationStatusLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
                {v2.lastSignal}
              </dt>
              <dd className="mt-1 break-words text-[color:var(--aipify-text)]">
                {model.lastSignalLabel}
              </dd>
            </div>
          </>
        ) : null}
        <div>
          <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
            {v2.paidServiceStatus}
          </dt>
          <dd className="mt-1 break-words text-[color:var(--aipify-text)]">{paidServiceLabel}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
            {v2.scope}
          </dt>
          <dd className="mt-1 break-words text-[color:var(--aipify-text)]">{model.scopeLabel}</dd>
        </div>
      </dl>

      <div className="min-w-0">
        <h4 className="text-sm font-semibold text-[color:var(--aipify-text)]">
          {v2.actionsTitle}
        </h4>
        <div className="mt-2 grid grid-cols-1 gap-2">
          {model.actions.map((action) => {
            const Icon = ACTION_ICONS[action.id];
            const label = v2.actions[action.id];
            const enabled = action.available;
            return (
              <button
                key={action.id}
                type="button"
                className={`${secondaryButtonClass} min-w-0 justify-start gap-2 overflow-hidden text-left`}
                disabled={!enabled}
                title={action.blockedReason ?? undefined}
                onClick={() => {
                  if (!enabled) return;
                  if (action.id === "open_website" && model.domainLabel) {
                    onOpenWebsite?.(model.domainLabel);
                  }
                  if (action.id === "secure_access") {
                    onSecureAccess?.();
                  }
                }}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 break-words whitespace-normal">
                  {label}
                </span>
                {enabled ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[color:var(--aipify-text-secondary)]" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
        {model.actions.some((action) => !action.available) ? (
          <p className="mt-2 text-xs text-[color:var(--aipify-text-secondary)]">
            {v2.actionsBlockedHint}
          </p>
        ) : null}
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm text-[color:var(--aipify-text)]">
        <p className="font-medium">{v2.secureAccessTitle}</p>
        <p className="mt-1 text-[color:var(--aipify-text-secondary)]">
          {v2.secureAccessBody}
        </p>
      </div>
    </aside>
  );
}
