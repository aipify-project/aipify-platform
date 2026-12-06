"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { AipifyIconId } from "@/lib/design/icons";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import {
  KOMPIS_DESTINATION_GROUPS,
  getKompisNavigationAction,
  listKompisDestinationsForAudiences,
  listKompisNavigationActions,
  resolveKompisDestinationGroup,
  type KompisDestinationGroupId,
  type KompisNavigationActionDefinition,
} from "@/lib/kompis-navigation";

export type KompisActionKeyPickerLabels = {
  title: string;
  search: string;
  empty: string;
  remove: string;
  unavailable: string;
  selectedCount: string;
  audiencesRequired: string;
  languageCenterNote: string;
  languageCenterLink: string;
  groups: Record<KompisDestinationGroupId, string>;
};

type KompisActionKeyPickerProps = {
  labels: KompisActionKeyPickerLabels;
  selected: string[];
  onChange: (next: string[]) => void;
  /** Entry audiences — destinations are filtered to matching Core registry audiences. */
  audiences?: readonly PlatformKompisAudience[];
  disabled?: boolean;
  /** Pre-resolved translated labels from Core Action Registry labelKeys (server-built). */
  actionLabels?: Record<string, string>;
};

function displayLabel(
  entry: KompisNavigationActionDefinition,
  actionLabels?: Record<string, string>,
): string {
  const fromCatalog = actionLabels?.[entry.actionKey]?.trim();
  if (fromCatalog) return fromCatalog;
  const leaf = entry.actionKey.includes(".")
    ? entry.actionKey.slice(entry.actionKey.lastIndexOf(".") + 1)
    : entry.actionKey;
  return leaf
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function KompisActionKeyPicker({
  labels,
  selected,
  onChange,
  audiences = [],
  disabled = false,
  actionLabels,
}: KompisActionKeyPickerProps) {
  const [query, setQuery] = useState("");
  const CheckIcon = AIPIFY_ICONS["action.select"]?.component;

  const catalog = useMemo(() => {
    if (audiences.length === 0) return [] as KompisNavigationActionDefinition[];
    return listKompisDestinationsForAudiences(audiences);
  }, [audiences]);

  const selectedEntries = useMemo(() => {
    const all = listKompisNavigationActions();
    return selected
      .map((key) => all.find((entry) => entry.actionKey === key) ?? getKompisNavigationAction(key))
      .filter((entry): entry is KompisNavigationActionDefinition => Boolean(entry));
  }, [selected]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const available = catalog.filter((entry) => !selected.includes(entry.actionKey));
    const matched = available.filter((entry) => {
      if (!q) return true;
      const label = displayLabel(entry, actionLabels).toLowerCase();
      return (
        label.includes(q) ||
        (entry.aliases ?? []).some((alias) => alias.toLowerCase().includes(q))
      );
    });

    const buckets = new Map<KompisDestinationGroupId, KompisNavigationActionDefinition[]>();
    for (const group of KOMPIS_DESTINATION_GROUPS) buckets.set(group, []);
    for (const entry of matched) {
      const group = resolveKompisDestinationGroup(entry);
      buckets.get(group)?.push(entry);
    }
    return KOMPIS_DESTINATION_GROUPS.map((id) => ({
      id,
      items: (buckets.get(id) ?? []).slice(0, 24),
    })).filter((group) => group.items.length > 0);
  }, [catalog, query, selected, actionLabels]);

  const selectedCountLabel = labels.selectedCount.replace(
    "{count}",
    String(selected.length),
  );

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-600">{labels.title}</p>
        <p className="text-xs font-medium text-slate-700">{selectedCountLabel}</p>
      </div>

      {selectedEntries.length > 0 ? (
        <ul className="space-y-1.5">
          {selectedEntries.map((entry) => {
            const Icon = AIPIFY_ICONS[entry.iconId as AipifyIconId]?.component;
            const label = displayLabel(entry, actionLabels);
            return (
              <li
                key={entry.actionKey}
                className="flex items-center gap-2 rounded-lg border-2 border-[#16A34A] bg-[#ECFDF5] px-2 py-1.5"
              >
                <span className="inline-flex size-7 items-center justify-center rounded-md bg-[#F0EAFE] text-violet-700">
                  {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900">
                  {label}
                </span>
                {CheckIcon ? (
                  <CheckIcon className="size-4 shrink-0 text-[#16A34A]" aria-hidden />
                ) : null}
                <button
                  type="button"
                  disabled={disabled}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-white disabled:opacity-50"
                  onClick={() =>
                    onChange(selected.filter((key) => key !== entry.actionKey))
                  }
                >
                  {labels.remove}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">{labels.empty}</p>
      )}

      <input
        type="search"
        value={query}
        disabled={disabled}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={labels.search}
        className="h-9 w-full rounded-lg border border-slate-200 px-2 text-sm text-slate-800 outline-none focus:border-violet-400"
      />

      {audiences.length === 0 ? (
        <p className="text-xs text-slate-500">{labels.audiencesRequired}</p>
      ) : grouped.length === 0 ? (
        query.trim() ? (
          <p className="text-xs text-slate-500">{labels.unavailable}</p>
        ) : (
          <p className="text-xs text-slate-500">{labels.unavailable}</p>
        )
      ) : (
        <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
          {grouped.map((group) => (
            <div key={group.id} className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {labels.groups[group.id]}
              </p>
              <ul className="space-y-1">
                {group.items.map((entry) => {
                  const Icon = AIPIFY_ICONS[entry.iconId as AipifyIconId]?.component;
                  const label = displayLabel(entry, actionLabels);
                  const isSelected = selected.includes(entry.actionKey);
                  return (
                    <li key={entry.actionKey}>
                      <button
                        type="button"
                        disabled={disabled || isSelected}
                        className={
                          isSelected
                            ? "flex w-full items-center gap-2 rounded-lg border-2 border-[#16A34A] bg-[#ECFDF5] px-2 py-1.5 text-left"
                            : "flex w-full items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-left hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50"
                        }
                        onClick={() => {
                          if (isSelected) return;
                          onChange([...selected, entry.actionKey]);
                        }}
                      >
                        <span className="inline-flex size-7 items-center justify-center rounded-md bg-[#F0EAFE] text-violet-700">
                          {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900">
                          {label}
                        </span>
                        {isSelected && CheckIcon ? (
                          <CheckIcon className="size-4 shrink-0 text-[#16A34A]" aria-hidden />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <p className="text-[11px] text-slate-500">
        {labels.languageCenterNote}{" "}
        <Link
          href="/platform/language-center?tab=governance"
          className="font-medium text-[#7C3AED] hover:underline"
        >
          {labels.languageCenterLink}
        </Link>
      </p>
    </div>
  );
}
