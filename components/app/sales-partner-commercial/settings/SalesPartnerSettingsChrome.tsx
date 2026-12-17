"use client";

/**
 * Shared Settings Center chrome for /app/sales-partner/settings.
 * One visual system — tabs, section cards, gated callouts, action footers.
 */

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { AipifyIconDefinition } from "@/lib/design/icons/types";

type LucideIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export type SettingsCapabilityState =
  | "ready"
  | "draft"
  | "not_activated"
  | "requires_separate_activation"
  | "prepared"
  | "locked";

export function settingsCapabilityKind(state: SettingsCapabilityState): AipifyStatusKind {
  switch (state) {
    case "ready":
      return "completed";
    case "draft":
      return "waiting";
    case "prepared":
      return "information";
    case "not_activated":
    case "requires_separate_activation":
    case "locked":
      return "restricted";
    default:
      return "information";
  }
}

export function SettingsPageHeader({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
}) {
  const Icon = icon;
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]"
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
            {title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
            {subtitle}
          </p>
        </div>
      </div>
    </header>
  );
}

export type SettingsTabItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
};

export function SettingsTabNav({
  ariaLabel,
  tabs,
  activeId,
}: {
  ariaLabel: string;
  tabs: readonly SettingsTabItem[];
  activeId: string;
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap gap-2 border-b border-[color:var(--aipify-border)] pb-3"
    >
      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
              selected
                ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)] shadow-sm"
                : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40 hover:text-[color:var(--aipify-text-primary)]"
            }`}
            aria-current={selected ? "page" : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SettingsSectionCard({
  title,
  description,
  icon,
  statusLabel,
  statusKind,
  children,
  footer,
  className = "",
}: {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  statusLabel?: string;
  statusKind?: AipifyStatusKind;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const Icon = icon;
  const showHeader = Boolean(title || description || Icon || statusLabel);
  return (
    <section className={`${AppLayoutClasses.card} space-y-4 ${className}`}>
      {showHeader ? (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {Icon ? (
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]"
                aria-hidden
              >
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            {title || description ? (
              <div className="min-w-0 space-y-1">
                {title ? (
                  <h2 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
                    {title}
                  </h2>
                ) : null}
                {description ? (
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">{description}</p>
                ) : null}
              </div>
            ) : null}
          </div>
          {statusLabel ? (
            <AipifyStatusBadge kind={statusKind ?? "information"} label={statusLabel} />
          ) : null}
        </header>
      ) : null}
      {children}
      {footer ? (
        <div className="border-t border-[color:var(--aipify-border)] pt-4">{footer}</div>
      ) : null}
    </section>
  );
}

export function SettingsGatedCallout({
  title,
  body,
  statusLabel,
  statusKind = "restricted",
  nextStep,
  nextHref,
  nextLabel,
}: {
  title: string;
  body: string;
  statusLabel: string;
  statusKind?: AipifyStatusKind;
  nextStep?: string;
  nextHref?: string;
  nextLabel?: string;
}) {
  return (
    <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-4 dark:border-amber-800/50 dark:bg-amber-950/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{title}</h3>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
          {nextStep ? (
            <p className="pt-1 text-xs text-[color:var(--aipify-text-muted)]">{nextStep}</p>
          ) : null}
        </div>
        <AipifyStatusBadge kind={statusKind} label={statusLabel} />
      </div>
      {nextHref && nextLabel ? (
        <Link
          href={nextHref}
          className="mt-3 inline-flex min-h-9 items-center rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 bg-white px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] hover:bg-[color:var(--aipify-companion-purple)]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          {nextLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function SettingsEmptyState({
  title,
  body,
  icon,
  statusLabel,
  statusKind = "information",
  primaryHref,
  primaryLabel,
  secondaryNote,
}: {
  title: string;
  body: string;
  icon: LucideIcon;
  statusLabel: string;
  statusKind?: AipifyStatusKind;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryNote?: string;
}) {
  const Icon = icon;
  return (
    <SettingsSectionCard
      title={title}
      description={body}
      icon={Icon}
      statusLabel={statusLabel}
      statusKind={statusKind}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {secondaryNote ? (
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{secondaryNote}</p>
          ) : (
            <span />
          )}
          {primaryHref && primaryLabel ? (
            <Link
              href={primaryHref}
              className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {primaryLabel}
            </Link>
          ) : null}
        </div>
      }
    />
  );
}

export function SettingsActionFooter({
  children,
  note,
}: {
  children: ReactNode;
  note?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-1 mt-2 rounded-xl border border-[color:var(--aipify-border)] bg-white/95 px-3 py-3 shadow-[0_-4px_16px_rgba(32,35,54,0.06)] backdrop-blur sm:px-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {note ? <p className="text-xs text-[color:var(--aipify-text-muted)]">{note}</p> : <span />}
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}

/** Purple icon well for Lucide icons used outside section headers. */
export function SettingsIconWell({
  icon: Icon,
  className = "",
}: {
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED] ${className}`}
      aria-hidden
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** Optional Aipify registry icon well when a semantic icon id is available. */
export function SettingsRegistryIconWell({
  icon,
}: {
  icon: AipifyIconDefinition;
}) {
  return (
    <span
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]"
      aria-hidden
    >
      <AipifyIcon icon={icon} size={16} />
    </span>
  );
}
