/**
 * Canonical economic identity for Platform sales / daily metrics.
 * Event-id dedup alone is insufficient when checkout.session.completed and
 * invoice.paid / invoice.payment_succeeded represent one payment.
 * Prefer invoice → checkout session → payment_intent → subscription+amount → evt_.
 */

export type CommerceEconomicRefs = {
  providerEventId?: string | null;
  invoiceRef?: string | null;
  checkoutSessionId?: string | null;
  paymentIntentId?: string | null;
  subscriptionId?: string | null;
  organizationId?: string | null;
  amountMajor?: number | null;
  currency?: string | null;
};

export function extractCommerceEconomicRefs(
  rawPayload: unknown,
  fallbacks?: Partial<CommerceEconomicRefs>,
): CommerceEconomicRefs {
  const payload =
    rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : {};

  const invoiceRef =
    fallbacks?.invoiceRef ||
    (typeof payload.invoice === "string" && payload.invoice.startsWith("in_")
      ? payload.invoice
      : null) ||
    (typeof payload.id === "string" && payload.id.startsWith("in_") ? payload.id : null);

  const checkoutSessionId =
    fallbacks?.checkoutSessionId ||
    (typeof payload.id === "string" && payload.id.startsWith("cs_")
      ? payload.id
      : null) ||
    (typeof payload.checkout_session === "string" && payload.checkout_session.startsWith("cs_")
      ? payload.checkout_session
      : null);

  const paymentIntentId =
    fallbacks?.paymentIntentId ||
    (typeof payload.payment_intent === "string" && payload.payment_intent.startsWith("pi_")
      ? payload.payment_intent
      : null) ||
    (typeof payload.id === "string" && payload.id.startsWith("pi_") ? payload.id : null);

  const subscriptionId =
    fallbacks?.subscriptionId ||
    (typeof payload.subscription === "string" && payload.subscription.startsWith("sub_")
      ? payload.subscription
      : null);

  return {
    providerEventId: fallbacks?.providerEventId ?? null,
    invoiceRef,
    checkoutSessionId,
    paymentIntentId,
    subscriptionId,
    organizationId: fallbacks?.organizationId ?? null,
    amountMajor: fallbacks?.amountMajor ?? null,
    currency: fallbacks?.currency ?? null,
  };
}

/**
 * All identity aliases for one payment. Rows that share any alias collapse to one sale.
 * Primary key (commerceSaleEconomicKey) prefers the strongest available alias.
 */
export function commerceSaleEconomicAliases(refs: CommerceEconomicRefs): string[] {
  const aliases: string[] = [];
  const invoice = refs.invoiceRef?.trim();
  if (invoice?.startsWith("in_")) aliases.push(`invoice:${invoice}`);

  const checkout = refs.checkoutSessionId?.trim();
  if (checkout?.startsWith("cs_")) aliases.push(`checkout:${checkout}`);

  const paymentIntent = refs.paymentIntentId?.trim();
  if (paymentIntent?.startsWith("pi_")) aliases.push(`pi:${paymentIntent}`);

  const sub = refs.subscriptionId?.trim();
  const currency = (refs.currency ?? "").trim().toUpperCase();
  if (sub?.startsWith("sub_") && currency && refs.amountMajor != null && Number.isFinite(refs.amountMajor)) {
    aliases.push(`sub:${sub}:${currency}:${refs.amountMajor}`);
  }

  const evt = refs.providerEventId?.trim();
  if (evt?.startsWith("evt_")) aliases.push(`evt:${evt}`);

  if (aliases.length === 0) {
    const org = refs.organizationId?.trim() || "unknown-org";
    aliases.push(`fallback:${org}:${currency || "xxx"}:${refs.amountMajor ?? "na"}`);
  }
  return [...new Set(aliases)];
}

/** Strongest single key for display / map primary — invoice > pi > checkout > sub > evt. */
export function commerceSaleEconomicKey(refs: CommerceEconomicRefs): string {
  return commerceSaleEconomicAliases(refs)[0]!;
}

/**
 * Find an existing cluster id if any alias of `refs` already belongs to a cluster.
 */
export function findCommerceSaleClusterId(
  aliasToCluster: Map<string, string>,
  refs: CommerceEconomicRefs,
): string | null {
  for (const alias of commerceSaleEconomicAliases(refs)) {
    const existing = aliasToCluster.get(alias);
    if (existing) return existing;
  }
  return null;
}

/** Register all aliases onto a cluster id (invoice-backed clusters keep their id when merged). */
export function bindCommerceSaleAliases(
  aliasToCluster: Map<string, string>,
  clusterId: string,
  refs: CommerceEconomicRefs,
): void {
  for (const alias of commerceSaleEconomicAliases(refs)) {
    aliasToCluster.set(alias, clusterId);
  }
}

/** Prefer invoice-backed rows over checkout-only when collapsing economic duplicates. */
export function commerceSaleEconomicRank(refs: CommerceEconomicRefs): number {
  if (refs.invoiceRef?.startsWith("in_")) return 0;
  if (refs.paymentIntentId?.startsWith("pi_")) return 1;
  if (refs.checkoutSessionId?.startsWith("cs_")) return 2;
  if (refs.providerEventId?.startsWith("evt_")) return 3;
  return 9;
}
