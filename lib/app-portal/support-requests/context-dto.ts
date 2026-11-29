/**
 * Support new-request context DTO — identity + licensed products.
 * Feature owner: CUSTOMER APP (Agent 3 identity/entitlement contract).
 * Never invents names, customer numbers, or product ownership.
 */

import {
  buildWorkspaceProductCards,
  type WorkspaceProductId,
} from "@/lib/commercial-packages/product-hero";
import {
  productAccessReadsUnavailable,
  type KompisProductAccessRead,
} from "@/lib/commercial-packages/portfolio-presentation";
import type { SupportProductOption } from "./types";

export type SupportRequestSenderDto = {
  fullName: string | null;
  initials: string | null;
  workspaceName: string | null;
  companyName: string | null;
  /** Official AIP-###### when present — never a raw UUID. */
  customerNumber: string | null;
  /** Same-origin avatar pointer only. */
  avatarUrl: string | null;
};

export type SupportRequestProductsDto = {
  /** Licensed / owned products only — same source as APP Mine produkter. */
  items: SupportProductOption[];
  /** True when entitlement reads failed soft — distinct from empty licensed set. */
  readUnavailable: boolean;
};

export type SupportRequestContextDto = {
  ok: true;
  sender: SupportRequestSenderDto;
  products: SupportRequestProductsDto;
};

export type SupportRequestContextErrorDto = {
  ok: false;
  error: "unauthorized" | "unavailable";
};

export type SupportProductLabelMap = Partial<Record<WorkspaceProductId, string>>;

/** Initials from a display name — never invents a person when name is empty. */
export function initialsFromDisplayName(fullName: string | null | undefined): string | null {
  const trimmed = (fullName ?? "").trim();
  if (!trimmed) return null;
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase();
  }
  return parts[0]!.slice(0, 2).toUpperCase();
}

/**
 * Build selectable product options from the same entitlement cards as APP navigation.
 * Growth Partner affiliation alone does not appear — sales_partner only when commercially licensed.
 */
export function buildSupportProductOptionsFromAccess(
  access: KompisProductAccessRead,
  labels: SupportProductLabelMap
): SupportRequestProductsDto {
  if (productAccessReadsUnavailable(access)) {
    return { items: [], readUnavailable: true };
  }

  const cards = buildWorkspaceProductCards(access);
  const items: SupportProductOption[] = [];
  for (const card of cards) {
    if (!card.inMyProducts) continue;
    const label = labels[card.id]?.trim();
    if (!label) continue;
    const plan =
      card.planChip && typeof card.planChip === "string" ? card.planChip.trim() : "";
    items.push({
      id: card.id,
      label: plan ? `${label} (${plan})` : label,
    });
  }
  return { items, readUnavailable: false };
}

export function buildSupportSenderDto(input: {
  fullName: string | null;
  initials?: string | null;
  workspaceName: string | null;
  companyName: string | null;
  customerNumber: string | null;
  avatarUrl: string | null;
}): SupportRequestSenderDto {
  const fullName = input.fullName?.trim() || null;
  const initials =
    (input.initials?.trim() || null) ?? initialsFromDisplayName(fullName);
  return {
    fullName,
    initials,
    workspaceName: input.workspaceName?.trim() || null,
    companyName: input.companyName?.trim() || null,
    customerNumber: input.customerNumber?.trim() || null,
    avatarUrl: input.avatarUrl?.trim() || null,
  };
}
