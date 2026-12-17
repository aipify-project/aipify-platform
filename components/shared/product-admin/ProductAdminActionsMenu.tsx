"use client";

/**
 * Shared product-list ellipsis menu — Platform Products, merchant products/import.
 * Feature owner: Agent 7 UI. Invokes existing routes / callbacks only.
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ChartColumn,
  EllipsisVertical,
  Eye,
  Pause,
  Pencil,
  Percent,
  Play,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type {
  ProductAdminActionId,
  ProductAdminActionItem,
  ProductAdminActionLabels,
} from "@/lib/product-catalog/product-admin-actions";

const ICONS: Record<ProductAdminActionId, LucideIcon> = {
  edit: Pencil,
  commission: Percent,
  stats: ChartColumn,
  preview: Eye,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  pause: Pause,
  activate: Play,
  archive: Archive,
  delete: Trash2,
};

type Props = {
  labels: ProductAdminActionLabels;
  items: ProductAdminActionItem[];
  onAction?: (id: ProductAdminActionId) => void | Promise<void>;
  align?: "start" | "end";
};

export function ProductAdminActionsMenu({
  labels,
  items,
  onAction,
  align = "end",
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const visible = items.filter((item) => item.availability.kind !== "hidden");

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function run(item: ProductAdminActionItem) {
    if (item.availability.kind !== "enabled") return;
    if (item.href) {
      setOpen(false);
      return;
    }
    setOpen(false);
    await onAction?.(item.id);
  }

  return (
    <div ref={rootRef} className="relative inline-flex justify-end">
      <button
        type="button"
        aria-label={labels.menuAria}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40 hover:text-[color:var(--aipify-companion-purple)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-companion-purple)]"
      >
        <EllipsisVertical className="h-4 w-4" aria-hidden />
      </button>
      {open ? (
        <ul
          id={menuId}
          role="menu"
          className={`absolute z-30 mt-2 min-w-[14.5rem] rounded-xl border border-[color:var(--aipify-border)] bg-white py-1.5 shadow-lg ${
            align === "end" ? "right-0" : "left-0"
          }`}
        >
          {visible.map((item) => {
            const Icon = ICONS[item.id];
            const disabled = item.availability.kind === "disabled";
            const reason =
              item.availability.kind === "disabled" ? item.availability.reason : null;
            const className = `flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium ${
              disabled
                ? "cursor-not-allowed text-[color:var(--aipify-text-muted)] opacity-70"
                : item.tone === "destructive"
                  ? "text-red-700 hover:bg-red-50"
                  : "text-[color:var(--aipify-text-primary)] hover:bg-[color:var(--aipify-surface-muted)]"
            }`;
            const body = (
              <>
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block">{item.label}</span>
                  {reason ? (
                    <span className="mt-0.5 block text-xs font-normal text-[color:var(--aipify-text-muted)]">
                      {reason}
                    </span>
                  ) : null}
                </span>
              </>
            );
            return (
              <li key={item.id} role="none">
                {item.separatorBefore ? (
                  <div
                    className="my-1 border-t border-[color:var(--aipify-border)]"
                    role="separator"
                  />
                ) : null}
                {item.href && !disabled ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    className={className}
                    onClick={() => setOpen(false)}
                  >
                    {body}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={disabled}
                    title={reason ?? undefined}
                    className={className}
                    onClick={() => void run(item)}
                  >
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
