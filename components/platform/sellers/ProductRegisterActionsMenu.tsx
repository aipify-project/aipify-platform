"use client";

/**
 * Shared product-list ellipsis menu for Platform Products (and reusable by merchant lists).
 * Actions call real handlers — no placeholder navigation. Destructive group last.
 */

import { useEffect, useId, useRef, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Eye,
  MoreVertical,
  Pause,
  Pencil,
  Percent,
  Play,
  Trash2,
} from "lucide-react";

export type ProductRegisterActionId =
  | "edit"
  | "commission"
  | "stats"
  | "preview"
  | "moveUp"
  | "moveDown"
  | "pause"
  | "activate"
  | "archive"
  | "delete";

export type ProductRegisterActionItem = {
  id: ProductRegisterActionId;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
  destructive?: boolean;
};

export type ProductRegisterActionsMenuLabels = {
  openMenu: string;
  edit: string;
  commission: string;
  stats: string;
  preview: string;
  moveUp: string;
  moveDown: string;
  pause: string;
  activate: string;
  archive: string;
  delete: string;
  orderingUnavailable: string;
  deleteBlocked: string;
};

const ICONS: Record<ProductRegisterActionId, typeof Pencil> = {
  edit: Pencil,
  commission: Percent,
  stats: BarChart3,
  preview: Eye,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  pause: Pause,
  activate: Play,
  archive: Archive,
  delete: Trash2,
};

export function buildDefaultProductRegisterActions(input: {
  labels: ProductRegisterActionsMenuLabels;
  salePublished: boolean;
  masterActive: boolean;
  canHardDelete: boolean;
  canReorder: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}): ProductRegisterActionItem[] {
  const { labels } = input;
  const pauseOrActivate: ProductRegisterActionItem = input.salePublished
    ? { id: "pause", label: labels.pause }
    : { id: "activate", label: labels.activate };

  return [
    { id: "edit", label: labels.edit },
    { id: "commission", label: labels.commission },
    { id: "stats", label: labels.stats },
    { id: "preview", label: labels.preview },
    {
      id: "moveUp",
      label: labels.moveUp,
      disabled: !input.canReorder || input.isFirstInGroup,
      disabledReason: !input.canReorder
        ? labels.orderingUnavailable
        : input.isFirstInGroup
          ? labels.orderingUnavailable
          : undefined,
    },
    {
      id: "moveDown",
      label: labels.moveDown,
      disabled: !input.canReorder || input.isLastInGroup,
      disabledReason: !input.canReorder
        ? labels.orderingUnavailable
        : input.isLastInGroup
          ? labels.orderingUnavailable
          : undefined,
    },
    pauseOrActivate,
    {
      id: "archive",
      label: labels.archive,
      disabled: !input.masterActive && !input.salePublished,
    },
    {
      id: "delete",
      label: labels.delete,
      destructive: true,
      disabled: !input.canHardDelete,
      disabledReason: input.canHardDelete ? undefined : labels.deleteBlocked,
    },
  ];
}

export function ProductRegisterActionsMenu({
  productKey,
  labels,
  items,
  onAction,
}: {
  productKey: string;
  labels: ProductRegisterActionsMenuLabels;
  items: ProductRegisterActionItem[];
  onAction: (action: ProductRegisterActionId, productKey: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const primary = items.filter((i) => !i.destructive);
  const destructive = items.filter((i) => i.destructive);

  return (
    <div ref={rootRef} className="relative flex justify-end">
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[color:var(--aipify-text-secondary)] hover:bg-[color:var(--aipify-accent-soft)] hover:text-[color:var(--aipify-companion-purple)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--aipify-companion-purple)]"
        aria-label={labels.openMenu}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-product-actions-trigger={productKey}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreVertical className="h-4 w-4" aria-hidden />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-1 min-w-[12.5rem] rounded-xl border border-[color:var(--aipify-border)] bg-white py-1 shadow-lg"
          data-product-actions-menu={productKey}
        >
          {primary.map((item) => {
            const Icon = ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[color:var(--aipify-text-primary)] hover:bg-[color:var(--aipify-accent-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  if (item.disabled) return;
                  setOpen(false);
                  buttonRef.current?.focus();
                  onAction(item.id, productKey);
                }}
              >
                <Icon className="h-4 w-4 shrink-0 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                <span className="flex-1">{item.label}</span>
              </button>
            );
          })}
          {destructive.length > 0 ? (
            <div className="my-1 border-t border-[color:var(--aipify-border)]" role="separator" />
          ) : null}
          {destructive.map((item) => {
            const Icon = ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  if (item.disabled) return;
                  setOpen(false);
                  buttonRef.current?.focus();
                  onAction(item.id, productKey);
                }}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="flex-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
