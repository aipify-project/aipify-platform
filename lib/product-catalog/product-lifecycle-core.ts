/**
 * Agent 1 Core contracts for product reorder / lifecycle / safe delete.
 * Agent 7 ProductAdminActionsMenu calls these via authenticated platform routes.
 * Feature owner: PLATFORM ADMIN (Core) + Agent 7 UI wiring.
 */

export const PRODUCT_LIFECYCLE_CORE_RPCS = [
  "admin_reorder_csp_sales_product",
  "admin_set_csp_sales_product_lifecycle",
  "admin_delete_csp_sales_product_if_safe",
] as const;

export type ProductLifecycleStatus = "active" | "paused" | "archived";

export type ProductReorderDirection = "up" | "down";

export const PRODUCT_LIFECYCLE_SQL_CANDIDATE =
  "docs/platform/sql-candidates/csp_product_lifecycle_reorder_archive_v1.sql" as const;

/** UI may enable move when Core reorder RPC is applied. */
export function productLifecycleReorderReady(flags: {
  coreRpcApplied: boolean;
}): boolean {
  return flags.coreRpcApplied === true;
}

export function productLifecycleArchiveReady(flags: {
  coreRpcApplied: boolean;
}): boolean {
  return flags.coreRpcApplied === true;
}

export function productLifecycleDeleteReady(flags: {
  coreRpcApplied: boolean;
  deleteEligible: boolean;
}): boolean {
  return flags.coreRpcApplied === true && flags.deleteEligible === true;
}
