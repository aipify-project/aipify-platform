/**
 * Idempotent product import with conflict + local override policy (Phase B).
 * Imported ≠ published to sellers.
 */

import type { CicCanonicalProduct } from "./canonical";
import { buildCanonicalProductId } from "./canonical";

export type CicImportCandidate = {
  externalProductId: string;
  externalVariantId: string | null;
  title: string;
  description: string | null;
  imageUrl: string | null;
  sku: string | null;
  currency: string;
  priceMinor: number;
  status: CicCanonicalProduct["status"];
  sourceVersion: string;
};

export type CicImportConflict = {
  kind: "already_exists" | "local_override" | "version_mismatch";
  existingCanonicalProductId: string;
  incomingSourceVersion: string;
  existingSourceVersion: string;
};

export type CicImportDecision =
  | { action: "insert"; product: CicCanonicalProduct }
  | { action: "skip"; reason: "identical" }
  | { action: "update_source"; product: CicCanonicalProduct }
  | { action: "conflict"; conflict: CicImportConflict; product: CicCanonicalProduct };

export function planProductImport(opts: {
  connectionId: string;
  providerId: CicCanonicalProduct["providerId"];
  candidate: CicImportCandidate;
  existing: CicCanonicalProduct | null;
  /** When true, never overwrite merchant localOverrides content fields. */
  preserveLocalOverrides: boolean;
}): CicImportDecision {
  const id = buildCanonicalProductId(
    opts.connectionId,
    opts.candidate.externalProductId,
    opts.candidate.externalVariantId,
  );
  const base: CicCanonicalProduct = {
    canonicalProductId: id,
    connectionId: opts.connectionId,
    providerId: opts.providerId,
    externalProductId: opts.candidate.externalProductId,
    externalVariantId: opts.candidate.externalVariantId,
    title: opts.candidate.title,
    description: opts.candidate.description,
    imageUrl: opts.candidate.imageUrl,
    sku: opts.candidate.sku,
    currency: opts.candidate.currency,
    priceMinor: opts.candidate.priceMinor,
    status: opts.candidate.status,
    sourceVersion: opts.candidate.sourceVersion,
    salesEligible: false,
    localOverrides: {},
  };

  if (!opts.existing) {
    return { action: "insert", product: base };
  }

  if (
    opts.existing.sourceVersion === opts.candidate.sourceVersion &&
    opts.existing.title === opts.candidate.title &&
    opts.existing.priceMinor === opts.candidate.priceMinor &&
    opts.existing.currency === opts.candidate.currency
  ) {
    return { action: "skip", reason: "identical" };
  }

  const hasOverrides =
    opts.preserveLocalOverrides &&
    Object.keys(opts.existing.localOverrides).length > 0;

  if (hasOverrides) {
    return {
      action: "conflict",
      conflict: {
        kind: "local_override",
        existingCanonicalProductId: opts.existing.canonicalProductId,
        incomingSourceVersion: opts.candidate.sourceVersion,
        existingSourceVersion: opts.existing.sourceVersion,
      },
      product: {
        ...base,
        title:
          typeof opts.existing.localOverrides.title === "string"
            ? opts.existing.localOverrides.title
            : base.title,
        localOverrides: opts.existing.localOverrides,
        salesEligible: opts.existing.salesEligible,
      },
    };
  }

  if (opts.existing.sourceVersion !== opts.candidate.sourceVersion) {
    return {
      action: "update_source",
      product: {
        ...base,
        localOverrides: opts.existing.localOverrides,
        salesEligible: opts.existing.salesEligible,
      },
    };
  }

  return {
    action: "conflict",
    conflict: {
      kind: "already_exists",
      existingCanonicalProductId: opts.existing.canonicalProductId,
      incomingSourceVersion: opts.candidate.sourceVersion,
      existingSourceVersion: opts.existing.sourceVersion,
    },
    product: base,
  };
}
