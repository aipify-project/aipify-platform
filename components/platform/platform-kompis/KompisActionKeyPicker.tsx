"use client";

import { useMemo, useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { AipifyIconId } from "@/lib/design/icons";
import {
  listKompisNavigationActionsForSurface,
  type KompisNavigationSurface,
} from "@/lib/kompis-navigation";

export type KompisActionKeyPickerLabels = {
  title: string;
  search: string;
  empty: string;
  remove: string;
  unavailable: string;
};

type KompisActionKeyPickerProps = {
  labels: KompisActionKeyPickerLabels;
  selected: string[];
  onChange: (next: string[]) => void;
  surface?: KompisNavigationSurface;
  disabled?: boolean;
  /** Optional localized label resolver — falls back to actionKey. */
  resolveLabel?: (actionKey: string, labelKey: string) => string;
};

export function KompisActionKeyPicker({
  labels,
  selected,
  onChange,
  surface = "platform",
  disabled = false,
  resolveLabel,
}: KompisActionKeyPickerProps) {
  const [query, setQuery] = useState("");
  const catalog = useMemo(
    () => listKompisNavigationActionsForSurface(surface),
    [surface],
  );
  const displayLabel = (actionKey: string, labelKey: string) => {
    const resolved = resolveLabel?.(actionKey, labelKey)?.trim();
    if (
      resolved &&
      !resolved.startsWith("platform.") &&
      !resolved.startsWith("customerApp.")
    ) {
      return resolved;
    }
    return actionKey;
  };
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((entry) => !selected.includes(entry.actionKey))
      .filter((entry) => {
        if (!q) return true;
        const label = displayLabel(entry.actionKey, entry.labelKey).toLowerCase();
        return (
          entry.actionKey.toLowerCase().includes(q) ||
          label.includes(q) ||
          entry.href.toLowerCase().includes(q) ||
          (entry.aliases ?? []).some((alias) => alias.toLowerCase().includes(q))
        );
      })
      .slice(0, 12);
  }, [catalog, query, selected, resolveLabel]);

  const selectedEntries = selected
    .map((key) => catalog.find((entry) => entry.actionKey === key))
    .filter(Boolean);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white px-3 py-3">
      <p className="text-xs font-medium text-slate-600">{labels.title}</p>
      {selectedEntries.length > 0 ? (
        <ul className="space-y-1.5">
          {selectedEntries.map((entry) => {
            if (!entry) return null;
            const Icon = AIPIFY_ICONS[entry.iconId as AipifyIconId]?.component;
            const label = displayLabel(entry.actionKey, entry.labelKey);
            return (
              <li
                key={entry.actionKey}
                className="flex items-center gap-2 rounded-lg border border-emerald-500 bg-emerald-50/60 px-2 py-1.5 ring-1 ring-emerald-500"
              >
                <span className="inline-flex size-7 items-center justify-center rounded-md bg-[#F0EAFE] text-violet-700">
                  {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-slate-900">
                    {label}
                  </span>
                  <span className="block truncate text-[10px] text-slate-500">{entry.href}</span>
                </span>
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
      {filtered.length > 0 ? (
        <ul className="max-h-40 space-y-1 overflow-y-auto">
          {filtered.map((entry) => {
            const Icon = AIPIFY_ICONS[entry.iconId as AipifyIconId]?.component;
            const label = displayLabel(entry.actionKey, entry.labelKey);
            return (
              <li key={entry.actionKey}>
                <button
                  type="button"
                  disabled={disabled}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-left hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50"
                  onClick={() => onChange([...selected, entry.actionKey])}
                >
                  <span className="inline-flex size-7 items-center justify-center rounded-md bg-[#F0EAFE] text-violet-700">
                    {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-900">
                      {label}
                    </span>
                    <span className="block truncate text-[10px] text-slate-500">
                      {entry.href}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : query.trim() ? (
        <p className="text-xs text-slate-500">{labels.unavailable}</p>
      ) : null}
    </div>
  );
}
