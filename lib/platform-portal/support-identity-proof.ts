/**
 * Support identity display proof. Never invent product names or avatars.
 * customer_id only when Core says unique; product/avatar only from proven fields.
 */

export type ProvenSupportIdentity = {
  customer_id: string | null;
  organization_name: string | null;
  product_label: string | null;
  avatar_url: string | null;
};

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

export function parseProvenSupportIdentity(row: Record<string, unknown> | null): ProvenSupportIdentity {
  if (!row || row.ok !== true || row.found !== true) {
    return {
      customer_id: null,
      organization_name: null,
      product_label: null,
      avatar_url: null,
    };
  }
  return {
    customer_id: nonEmpty(row.customer_id),
    organization_name: nonEmpty(row.organization_name),
    product_label: nonEmpty(row.product_label),
    avatar_url: nonEmpty(row.avatar_url),
  };
}

/** Reject plan keys / license_type / related_module as product labels. */
export function isInventedSupportProductLabel(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const v = raw.trim().toLowerCase();
  if (!v) return false;
  return (
    v.includes("_") ||
    v === "starter" ||
    v === "growth" ||
    v === "professional" ||
    v === "business" ||
    v === "enterprise"
  );
}
