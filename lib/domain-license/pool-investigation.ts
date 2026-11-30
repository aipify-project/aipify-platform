/**
 * Read-only domain license pool investigation facts (V24).
 * Does not mutate capacity, domains, or entitlements.
 */

export type DomainLicensePurchaseAuditFact = {
  auditId: string;
  createdAtIso: string;
  actorUserId: string | null;
  quantity: number;
  /** No Stripe/payment_ref present on historical purchase_domain_license audits. */
  paymentRef: string | null;
  stripeEventId: string | null;
  stripeInvoiceId: string | null;
};

export type DomainHistoryFact = {
  domainId: string;
  /** Opaque placeholder for reports — never embed real customer hostnames in Core docs. */
  domainRef: string;
  domainStatus: string;
  licenseStatus: string | null;
  isPrimary: boolean;
  createdAtIso: string | null;
  updatedAtIso: string | null;
};

export type DomainPoolInvestigation = {
  organizationId: string;
  pool: {
    includedLicenses: number;
    purchasedAdditionalLicenses: number;
    total: number;
    createdAtIso: string | null;
    updatedAtIso: string | null;
  };
  usage: {
    activeCount: number;
    pendingCount: number;
    removedCount: number;
    usedConsumingSeats: number;
    available: number;
  };
  purchases: DomainLicensePurchaseAuditFact[];
  domains: DomainHistoryFact[];
  conclusions: {
    purchasedCountMatchesAuditQuantitySum: boolean;
    anyPurchaseHasPaymentReference: boolean;
    purchaseMechanism: "perform_domain_license_action.purchase_domain_license";
    paymentEventsLinked: false;
    capacityChangedByThisModule: false;
  };
};

export function buildDomainPoolInvestigation(input: {
  organizationId: string;
  pool: {
    includedLicenses: number;
    purchasedAdditionalLicenses: number;
    createdAtIso?: string | null;
    updatedAtIso?: string | null;
  };
  domains: Array<{
    domainId: string;
    domainRef: string;
    domainStatus: string;
    licenseStatus: string | null;
    isPrimary: boolean;
    createdAtIso?: string | null;
    updatedAtIso?: string | null;
  }>;
  purchases: Array<{
    auditId: string;
    createdAtIso: string;
    actorUserId?: string | null;
    quantity: number;
    paymentRef?: string | null;
    stripeEventId?: string | null;
    stripeInvoiceId?: string | null;
  }>;
}): DomainPoolInvestigation {
  const activeCount = input.domains.filter((d) => d.domainStatus === "active").length;
  const pendingCount = input.domains.filter((d) => d.domainStatus === "pending").length;
  const removedCount = input.domains.filter((d) => d.domainStatus === "removed").length;
  const used = activeCount + pendingCount;
  const total = input.pool.includedLicenses + input.pool.purchasedAdditionalLicenses;
  const purchaseQtySum = input.purchases.reduce((n, p) => n + p.quantity, 0);
  const purchases: DomainLicensePurchaseAuditFact[] = input.purchases.map((p) => ({
    auditId: p.auditId,
    createdAtIso: p.createdAtIso,
    actorUserId: p.actorUserId ?? null,
    quantity: p.quantity,
    paymentRef: p.paymentRef ?? null,
    stripeEventId: p.stripeEventId ?? null,
    stripeInvoiceId: p.stripeInvoiceId ?? null,
  }));

  return {
    organizationId: input.organizationId,
    pool: {
      includedLicenses: input.pool.includedLicenses,
      purchasedAdditionalLicenses: input.pool.purchasedAdditionalLicenses,
      total,
      createdAtIso: input.pool.createdAtIso ?? null,
      updatedAtIso: input.pool.updatedAtIso ?? null,
    },
    usage: {
      activeCount,
      pendingCount,
      removedCount,
      usedConsumingSeats: used,
      available: Math.max(0, total - used),
    },
    purchases,
    domains: input.domains.map((d) => ({
      domainId: d.domainId,
      domainRef: d.domainRef,
      domainStatus: d.domainStatus,
      licenseStatus: d.licenseStatus,
      isPrimary: d.isPrimary,
      createdAtIso: d.createdAtIso ?? null,
      updatedAtIso: d.updatedAtIso ?? null,
    })),
    conclusions: {
      purchasedCountMatchesAuditQuantitySum:
        purchaseQtySum === input.pool.purchasedAdditionalLicenses,
      anyPurchaseHasPaymentReference: purchases.some(
        (p) => Boolean(p.paymentRef || p.stripeEventId || p.stripeInvoiceId),
      ),
      purchaseMechanism: "perform_domain_license_action.purchase_domain_license",
      paymentEventsLinked: false,
      capacityChangedByThisModule: false,
    },
  };
}

/** Production evidence snapshot for TENANT (historical reference org) — read-only facts. */
export const DOMAIN_POOL_INVESTIGATION_V24_FACTS = buildDomainPoolInvestigation({
  organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
  pool: {
    includedLicenses: 1,
    purchasedAdditionalLicenses: 2,
    createdAtIso: "2026-06-20T02:18:13.784817+00:00",
    updatedAtIso: "2026-10-12T16:33:45.834811+00:00",
  },
  domains: [
    {
      domainId: "78845851-5255-4e34-b60a-d3dc940590b5",
      domainRef: "DOMENE_PRIMARY_INCLUDED",
      domainStatus: "active",
      licenseStatus: "included",
      isPrimary: true,
      createdAtIso: "2026-07-06T20:23:00.413701+00:00",
    },
    {
      domainId: "0bf7d991-67ad-4885-839f-e95645d3df52",
      domainRef: "DOMENE_REMOVED_TYPO",
      domainStatus: "removed",
      licenseStatus: "licensed",
      isPrimary: false,
      createdAtIso: "2026-07-06T20:47:00.495182+00:00",
      updatedAtIso: "2026-07-06T21:55:27.524815+00:00",
    },
    {
      domainId: "71446c5a-a140-4581-a12d-b08c0066a3f7",
      domainRef: "DOMENE_ACTIVE_LICENSED",
      domainStatus: "active",
      licenseStatus: "licensed",
      isPrimary: false,
      createdAtIso: "2026-07-06T21:55:27.524815+00:00",
    },
  ],
  purchases: [
    {
      auditId: "4d6b54fb-9b57-48ee-bb73-b14519188fc5",
      createdAtIso: "2026-07-06T20:46:45.185247+00:00",
      actorUserId: "0f1ea9dd-09c4-48af-b890-834fa87c6e06",
      quantity: 1,
    },
    {
      auditId: "34fa7f7a-fc95-44a8-bcd4-949b0203195e",
      createdAtIso: "2026-10-12T16:33:45.834811+00:00",
      actorUserId: "0f1ea9dd-09c4-48af-b890-834fa87c6e06",
      quantity: 1,
    },
  ],
});
