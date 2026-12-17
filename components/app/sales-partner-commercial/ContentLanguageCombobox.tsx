"use client";

/**
 * Accessible content-language combobox for company document workflows.
 * Uses GLC-supplied locale rows (native name + optional flag) — never a native
 * full-width Safari select, and never a hardcoded closed language array.
 */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, Globe2 } from "lucide-react";

export type ContentLanguageOption = {
  id: string;
  label: string;
  flagSrc?: string | null;
  flagEmoji?: string | null;
  statusHint?: string | null;
};

type Props = {
  value: string;
  options: ContentLanguageOption[];
  onChange: (id: string) => void;
  label: string;
  searchLabel: string;
  noMatchLabel: string;
  listLabel: string;
  disabled?: boolean;
};

export function ContentLanguageCombobox({
  value,
  options,
  onChange,
  label,
  searchLabel,
  noMatchLabel,
  listLabel,
  disabled = false,
}: Props) {
  const listId = useId();
  const searchId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const selected = options.find((row) => row.id === value) ?? null;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter(
      (row) =>
        row.id.toLowerCase().includes(needle) ||
        row.label.toLowerCase().includes(needle),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    searchRef.current?.focus();
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen(false);
        if (previous instanceof HTMLElement) previous.focus();
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  function choose(id: string) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  function onSearchKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) choose(option.id);
    }
  }

  return (
    <div ref={rootRef} className="relative max-w-md">
      <span className="mb-1 block text-sm font-medium text-[color:var(--aipify-text-primary)]">
        {label}
      </span>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-left text-sm text-[color:var(--aipify-text-primary)] shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <LanguageFlag option={selected} />
          <span className="truncate font-medium">{selected?.label ?? value}</span>
          {selected?.statusHint ? (
            <span className="truncate text-xs text-[color:var(--aipify-text-muted)]">
              {selected.statusHint}
            </span>
          ) : null}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[color:var(--aipify-text-muted)]" aria-hidden />
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-[color:var(--aipify-border)] bg-white p-2 shadow-lg ring-1 ring-[#F0EAFE]">
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            value={query}
            aria-label={searchLabel}
            aria-controls={listId}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKey}
            placeholder={searchLabel}
            className="mb-2 w-full rounded-lg border border-[color:var(--aipify-border)] bg-[#FBF8FF] px-3 py-2 text-sm text-[color:var(--aipify-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)]"
          />
          <ul
            id={listId}
            role="listbox"
            aria-label={listLabel}
            className="max-h-64 overflow-y-auto overscroll-contain"
          >
            {filtered.length === 0 ? (
              <li className="px-2 py-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {noMatchLabel}
              </li>
            ) : (
              filtered.map((option, index) => {
                const isSelected = option.id === value;
                const active = index === activeIndex;
                return (
                  <li key={option.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(option.id)}
                      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] ${
                        active ? "bg-[#F0EAFE] text-[color:var(--aipify-text-primary)]" : "text-[color:var(--aipify-text-primary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <LanguageFlag option={option} />
                        <span className="truncate">{option.label}</span>
                      </span>
                      {isSelected ? (
                        <Check className="h-4 w-4 shrink-0 text-[#7C3AED]" aria-hidden />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function LanguageFlag({ option }: { option: ContentLanguageOption | null }) {
  if (option?.flagSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small locale flag asset
      <img
        src={option.flagSrc}
        alt=""
        width={20}
        height={14}
        className="h-3.5 w-5 shrink-0 rounded-sm object-cover"
      />
    );
  }
  if (option?.flagEmoji) {
    return (
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-sm" aria-hidden>
        {option.flagEmoji}
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F0EAFE] text-[#7C3AED]"
      aria-hidden
    >
      <Globe2 className="h-3 w-3" />
    </span>
  );
}
