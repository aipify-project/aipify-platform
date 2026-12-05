/**
 * Seller personal collections + share link shapes.
 * Unique seller/product links, curated collections (1–2 or many), general store referral.
 * No Core writes — pure model helpers until sales-link writer YES.
 */

export type CicSellerLinkKind =
  | "product"
  | "collection"
  | "general_store_referral";

export type CicSellerCollectionItem = {
  productId: string;
  /** Must be authorized published merchant product in same tenant/program. */
  publicationStatus: "published";
};

export type CicSellerCollection = {
  collectionId: string;
  sellerMembershipId: string;
  tenantId: string;
  programId: string;
  title: string;
  /** Seller chooses 1–2 or many published items. */
  items: readonly CicSellerCollectionItem[];
  shareToken: string | null;
};

export type CicSellerShareLink = {
  kind: CicSellerLinkKind;
  path: string;
  sellerMembershipId: string;
  productId: string | null;
  collectionId: string | null;
};

export type CicSellerCollectionValidation =
  | { ok: true; collection: CicSellerCollection }
  | {
      ok: false;
      issues: Array<
        | "title_required"
        | "items_required"
        | "item_not_published"
        | "duplicate_product"
        | "tenant_program_required"
      >;
    };

export function buildCicProductShareLink(opts: {
  sellerMembershipId: string;
  referralToken: string;
  productId: string;
}): CicSellerShareLink {
  return {
    kind: "product",
    path: `/r/${opts.referralToken}/p/${opts.productId}`,
    sellerMembershipId: opts.sellerMembershipId,
    productId: opts.productId,
    collectionId: null,
  };
}

export function buildCicGeneralStoreReferralLink(opts: {
  sellerMembershipId: string;
  referralToken: string;
}): CicSellerShareLink {
  return {
    kind: "general_store_referral",
    path: `/r/${opts.referralToken}`,
    sellerMembershipId: opts.sellerMembershipId,
    productId: null,
    collectionId: null,
  };
}

export function buildCicCollectionShareLink(opts: {
  sellerMembershipId: string;
  referralToken: string;
  collectionId: string;
}): CicSellerShareLink {
  return {
    kind: "collection",
    path: `/r/${opts.referralToken}/c/${opts.collectionId}`,
    sellerMembershipId: opts.sellerMembershipId,
    productId: null,
    collectionId: opts.collectionId,
  };
}

export function validateCicSellerCollection(input: {
  collectionId: string;
  sellerMembershipId: string;
  tenantId: string;
  programId: string;
  title: string;
  items: readonly { productId: string; publicationStatus: string }[];
  shareToken: string | null;
}): CicSellerCollectionValidation {
  const issues: Array<
    | "title_required"
    | "items_required"
    | "item_not_published"
    | "duplicate_product"
    | "tenant_program_required"
  > = [];

  if (!input.tenantId.trim() || !input.programId.trim()) {
    issues.push("tenant_program_required");
  }
  if (!input.title.trim()) issues.push("title_required");
  if (input.items.length < 1) issues.push("items_required");

  const seen = new Set<string>();
  const published: CicSellerCollectionItem[] = [];
  for (const item of input.items) {
    if (item.publicationStatus !== "published") {
      issues.push("item_not_published");
      continue;
    }
    if (seen.has(item.productId)) {
      issues.push("duplicate_product");
      continue;
    }
    seen.add(item.productId);
    published.push({ productId: item.productId, publicationStatus: "published" });
  }

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    collection: {
      collectionId: input.collectionId,
      sellerMembershipId: input.sellerMembershipId,
      tenantId: input.tenantId,
      programId: input.programId,
      title: input.title.trim().slice(0, 120),
      items: published,
      shareToken: input.shareToken,
    },
  };
}

/** Seller register displays only authorized published merchant products. */
export function filterAuthorizedPublishedProducts<
  T extends { publicationStatus: string; tenantId: string; programId: string },
>(opts: {
  tenantId: string;
  programId: string;
  products: readonly T[];
}): T[] {
  return opts.products.filter(
    (p) =>
      p.publicationStatus === "published" &&
      p.tenantId === opts.tenantId &&
      p.programId === opts.programId,
  );
}
