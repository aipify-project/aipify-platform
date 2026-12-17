"use client";

/**
 * Seller-specific product ellipsis menu — APP Seller Panel only.
 * Feature owner: Agent 7 UI. Invokes existing routes / clipboard only.
 * Portaled to document.body so overflow-x-auto tables cannot clip the menu.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ChartColumn,
  ClipboardCopy,
  Download,
  EllipsisVertical,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Link2,
  Megaphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { AipifyOverlayZIndex } from "@/lib/design/overlay-layer";
import type {
  SellerProductActionId,
  SellerProductActionItem,
  SellerProductActionLabels,
} from "@/lib/sales-partner-commercial-product/seller-product-actions";

const ICONS: Record<SellerProductActionId, LucideIcon> = {
  view_product: Eye,
  open_sales_link: ExternalLink,
  copy_sales_link: Link2,
  view_commission_terms: FileText,
  marketing_materials: Megaphone,
  download_images: Download,
  copy_sales_description: ClipboardCopy,
  product_sales_stats: ChartColumn,
  product_training: GraduationCap,
  kompis_help: Sparkles,
};

type Props = {
  labels: SellerProductActionLabels;
  items: SellerProductActionItem[];
  onAction?: (id: SellerProductActionId) => void | Promise<void>;
  align?: "start" | "end";
};

type MenuCoords = { top: number; left: number; maxHeight: number };

export function SellerProductActionsMenu({
  labels,
  items,
  onAction,
  align = "end",
}: Props) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const menuId = useId();
  const visible = items.filter((item) => item.availability.kind !== "hidden");

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) {
      setCoords(null);
      return;
    }
    function place() {
      const button = buttonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const menuWidth = Math.min(320, Math.max(256, menuRef.current?.offsetWidth ?? 256));
      const viewportPadding = 8;
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const spaceAbove = rect.top - viewportPadding;
      const preferBelow = spaceBelow >= 220 || spaceBelow >= spaceAbove;
      const maxHeight = Math.max(160, preferBelow ? spaceBelow : spaceAbove);
      let left =
        align === "end" ? rect.right - menuWidth : rect.left;
      left = Math.min(
        Math.max(viewportPadding, left),
        window.innerWidth - menuWidth - viewportPadding,
      );
      const top = preferBelow
        ? rect.bottom + 8
        : Math.max(viewportPadding, rect.top - maxHeight - 8);
      setCoords({ top, left, maxHeight });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, visible.length]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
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
    if (item.href && !item.id.startsWith("copy_") && item.id !== "kompis_help") {
      setOpen(false);
      return;
    }
    setOpen(false);
    await onAction?.(item.id);
  }

  const menu =
    open && mounted && coords
      ? createPortal(
          <ul
            ref={menuRef}
            id={menuId}
            role="menu"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              zIndex: AipifyOverlayZIndex.companionNested,
              maxHeight: coords.maxHeight,
            }}
            className="min-w-[16rem] max-w-[20rem] overflow-y-auto rounded-xl border border-[color:var(--aipify-border)] bg-white py-1.5 shadow-lg"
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
                  {item.href &&
                  !disabled &&
                  item.id !== "copy_sales_link" &&
                  item.id !== "copy_sales_description" &&
                  item.id !== "kompis_help" ? (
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
          </ul>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className="relative inline-flex justify-end">
      <button
        ref={buttonRef}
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
      {menu}
    </div>
  );
}
