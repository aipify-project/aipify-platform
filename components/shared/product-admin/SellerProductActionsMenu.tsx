"use client";

/**
 * Seller-specific product ellipsis menu — APP Seller Panel only.
 * Feature owner: Agent 7 UI. Invokes existing routes / clipboard only.
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChartColumn,
  ClipboardCopy,
  Download,
  EllipsisVertical,
  ExternalLink,
  Eye,
  HelpCircle,
  Link2,
  Percent,
  type LucideIcon,
} from "lucide-react";
import type {
  SellerProductActionId,
  SellerProductActionItem,
  SellerProductActionLabels,
} from "@/lib/sales-partner-commercial-product/seller-product-actions";

const ICONS: Record<SellerProductActionId, LucideIcon> = {
  view_product: Eye,
  open_sales_link: ExternalLink,
  copy_sales_link: Link2,
  view_commission_terms: Percent,
  marketing_materials: BookOpen,
  download_images: Download,
  copy_sales_description: ClipboardCopy,
  product_sales_stats: ChartColumn,
  product_training: BookOpen,
  kompis_help: HelpCircle,
};

type Props = {
  labels: SellerProductActionLabels;
  items: SellerProductActionItem[];
  onAction?: (id: SellerProductActionId) => void | Promise<void>;
  align?: "start" | "end";
};

export function SellerProductActionsMenu({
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

  async function run(item: SellerProductActionItem) {
    if (item.availability.kind !== "enabled") return;
    if (item.href && !item.id.startsWith("copy_")) {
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
          className={`absolute z-30 mt-2 min-w-[16rem] rounded-xl border border-[color:var(--aipify-border)] bg-white py-1.5 shadow-lg ${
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
                {item.href && !disabled && item.id !== "copy_sales_link" && item.id !== "copy_sales_description" ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    className={className}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {body}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={disabled}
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
