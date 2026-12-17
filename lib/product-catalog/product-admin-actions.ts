/**
 * Shared product-admin row actions contract (Platform + merchant APP).
 * Feature owner: CUSTOMER APP / PLATFORM UI (Agent 7).
 * Financial persist/lifecycle RPCs remain Agent 1 — UI only calls existing permanent routes.
 */

export const PRODUCT_ADMIN_ACTION_IDS = [
  "edit",
  "commission",
  "stats",
  "preview",
  "moveUp",
  "moveDown",
  "pause",
  "activate",
  "archive",
  "delete",
] as const;

export type ProductAdminActionId = (typeof PRODUCT_ADMIN_ACTION_IDS)[number];

export type ProductAdminActionTone = "default" | "destructive";

export type ProductAdminActionAvailability =
  | { kind: "enabled" }
  | { kind: "disabled"; reason: string }
  | { kind: "hidden" };

export type ProductAdminActionItem = {
  id: ProductAdminActionId;
  label: string;
  tone?: ProductAdminActionTone;
  separatorBefore?: boolean;
  availability: ProductAdminActionAvailability;
  href?: string;
};

export type ProductAdminActionLabels = {
  menuAria: string;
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
  /** Shown when reorder RPC is unavailable or list is not Core-backed. */
  moveUnavailable: string;
  /** Shown when archive/delete is ineligible or Core lifecycle RPC is closed. */
  destructiveUnavailable: string;
  /** Pause/activate channel write failed or closed. */
  channelUnavailable: string;
};

export type ProductAdminActionContext = {
  productKey: string;
  /** True when SALE (or equivalent) channel is currently offering new sales. */
  salePublished: boolean;
  /** True when product is only a safe unused draft eligible for hard delete. */
  deleteEligible?: boolean;
  /** When true and Core lifecycle allows, archive is enabled. */
  canArchive?: boolean;
  /** When false, move actions stay disabled with reason. */
  canReorder?: boolean;
  /** When false, pause/activate stay disabled. */
  canToggleSaleChannel?: boolean;
  /** Surface-specific hrefs — must point at existing permanent routes. */
  hrefs: {
    edit: string;
    commission: string;
    stats: string;
    preview: string;
  };
};

export function buildProductAdminActionItems(
  labels: ProductAdminActionLabels,
  ctx: ProductAdminActionContext,
): ProductAdminActionItem[] {
  const canReorder = ctx.canReorder === true;
  const canToggle = ctx.canToggleSaleChannel === true;
  const pauseOrActivate: ProductAdminActionItem = ctx.salePublished
    ? {
        id: "pause",
        label: labels.pause,
        separatorBefore: true,
        availability: canToggle
          ? { kind: "enabled" }
          : { kind: "disabled", reason: labels.channelUnavailable },
      }
    : {
        id: "activate",
        label: labels.activate,
        separatorBefore: true,
        availability: canToggle
          ? { kind: "enabled" }
          : { kind: "disabled", reason: labels.channelUnavailable },
      };

  return [
    {
      id: "edit",
      label: labels.edit,
      availability: { kind: "enabled" },
      href: ctx.hrefs.edit,
    },
    {
      id: "commission",
      label: labels.commission,
      availability: { kind: "enabled" },
      href: ctx.hrefs.commission,
    },
    {
      id: "stats",
      label: labels.stats,
      availability: { kind: "enabled" },
      href: ctx.hrefs.stats,
    },
    {
      id: "preview",
      label: labels.preview,
      availability: { kind: "enabled" },
      href: ctx.hrefs.preview,
    },
    {
      id: "moveUp",
      label: labels.moveUp,
      separatorBefore: true,
      availability: canReorder
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.moveUnavailable },
    },
    {
      id: "moveDown",
      label: labels.moveDown,
      availability: canReorder
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.moveUnavailable },
    },
    pauseOrActivate,
    {
      id: "archive",
      label: labels.archive,
      availability:
        ctx.canArchive === true
          ? { kind: "enabled" }
          : { kind: "disabled", reason: labels.destructiveUnavailable },
    },
    {
      id: "delete",
      label: labels.delete,
      tone: "destructive",
      separatorBefore: true,
      availability:
        ctx.deleteEligible === true
          ? { kind: "enabled" }
          : { kind: "disabled", reason: labels.destructiveUnavailable },
    },
  ];
}

export function platformProductAdminHrefs(productKey: string): ProductAdminActionContext["hrefs"] {
  const key = encodeURIComponent(productKey);
  return {
    edit: `/platform/sellers/products/${key}`,
    commission: `/platform/sellers/commission-rates?product=${key}`,
    stats: `/platform/sellers/commissions?product=${key}`,
    preview: `/app/explore?product=${key}`,
  };
}

export function merchantProductAdminHrefs(productKey: string): ProductAdminActionContext["hrefs"] {
  const key = encodeURIComponent(productKey);
  return {
    edit: `/app/sales-partner/sales?tab=products&product=${key}`,
    commission: `/app/sales-partner/sales?tab=products&product=${key}&focus=commission`,
    stats: `/app/sales-partner/sales?tab=sales&product=${key}`,
    preview: `/app/explore?product=${key}&view=seller`,
  };
}

/** Platform Shopify-inspired editor + import surfaces share Platform hrefs. */
export function importProductAdminHrefs(productKey: string): ProductAdminActionContext["hrefs"] {
  return platformProductAdminHrefs(productKey);
}
