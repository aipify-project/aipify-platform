/**
 * Session-process operational register for Sales Partner products/collections.
 * Used when Core writers are not YES-activated — never claims Core persistence.
 * Not a mock catalog dump: only merchant-entered or explicitly imported drafts.
 */

import { randomUUID } from "node:crypto";
import type { ProductCommissionRegisterDraft } from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { CicSellerCollection } from "./seller-collections";

export const OPERATIONAL_REGISTER_PERSISTENCE = "session_operational_not_core" as const;

export type OperationalProductRow = {
  id: string;
  organizationId: string;
  programId: string;
  draft: ProductCommissionRegisterDraft;
  mappingStatus: string;
  sourceConnectionId: string | null;
  sourceProviderId: string | null;
  commissionSnapshot: {
    mode: "fixed" | "percent";
    fixedAmountMajor: number | null;
    percentRate: number | null;
    currency: string;
    approvedAt: string;
  } | null;
  updatedAt: string;
};

export type OperationalCollectionRow = CicSellerCollection & {
  organizationId: string;
  updatedAt: string;
};

type OrgBucket = {
  products: Map<string, OperationalProductRow>;
  collections: Map<string, OperationalCollectionRow>;
};

const STORE = new Map<string, OrgBucket>();

function bucket(organizationId: string): OrgBucket {
  let b = STORE.get(organizationId);
  if (!b) {
    b = { products: new Map(), collections: new Map() };
    STORE.set(organizationId, b);
  }
  return b;
}

export function listOperationalProducts(
  organizationId: string,
  programId?: string,
): OperationalProductRow[] {
  const rows = [...bucket(organizationId).products.values()];
  return rows
    .filter((r) => (programId ? r.programId === programId : true))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function listPublishedOperationalProducts(opts: {
  organizationId: string;
  programId: string;
}): OperationalProductRow[] {
  return listOperationalProducts(opts.organizationId, opts.programId).filter(
    (r) => r.draft.publicationStatus === "published",
  );
}

export function upsertOperationalProduct(input: {
  organizationId: string;
  programId: string;
  id?: string;
  draft: ProductCommissionRegisterDraft;
  mappingStatus: string;
  sourceConnectionId?: string | null;
  sourceProviderId?: string | null;
}): OperationalProductRow {
  const b = bucket(input.organizationId);
  const id = input.id?.trim() || randomUUID();
  const existing = b.products.get(id);
  const now = new Date().toISOString();

  let commissionSnapshot = existing?.commissionSnapshot ?? null;
  if (input.draft.publicationStatus === "published") {
    commissionSnapshot = {
      mode: input.draft.mode,
      fixedAmountMajor: input.draft.fixedAmountMajor,
      percentRate: input.draft.percentRate,
      currency: input.draft.currency,
      approvedAt: now,
    };
  }

  const row: OperationalProductRow = {
    id,
    organizationId: input.organizationId,
    programId: input.programId,
    draft: input.draft,
    mappingStatus: input.mappingStatus,
    sourceConnectionId: input.sourceConnectionId ?? existing?.sourceConnectionId ?? null,
    sourceProviderId: input.sourceProviderId ?? existing?.sourceProviderId ?? null,
    commissionSnapshot,
    updatedAt: now,
  };
  b.products.set(id, row);
  return row;
}

export function archiveOperationalProduct(
  organizationId: string,
  productId: string,
): OperationalProductRow | null {
  const b = bucket(organizationId);
  const existing = b.products.get(productId);
  if (!existing) return null;
  const row: OperationalProductRow = {
    ...existing,
    draft: { ...existing.draft, publicationStatus: "archived" },
    updatedAt: new Date().toISOString(),
  };
  b.products.set(productId, row);
  return row;
}

export function upsertOperationalCollection(
  organizationId: string,
  collection: CicSellerCollection,
): OperationalCollectionRow {
  const b = bucket(organizationId);
  const row: OperationalCollectionRow = {
    ...collection,
    organizationId,
    updatedAt: new Date().toISOString(),
  };
  b.collections.set(collection.collectionId, row);
  return row;
}

export function getOperationalCollection(
  organizationId: string,
  collectionId: string,
): OperationalCollectionRow | null {
  return bucket(organizationId).collections.get(collectionId) ?? null;
}

export function listOperationalCollections(
  organizationId: string,
  programId?: string,
): OperationalCollectionRow[] {
  return [...bucket(organizationId).collections.values()].filter((c) =>
    programId ? c.programId === programId : true,
  );
}

/** Test helper — clears one org bucket. */
export function clearOperationalRegisterForTests(organizationId: string): void {
  STORE.delete(organizationId);
}
