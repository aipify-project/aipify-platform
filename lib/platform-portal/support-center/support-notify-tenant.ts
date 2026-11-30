/**
 * Support notify tenant resolution — mirrors SQL candidate v3.
 * Presence tenant_id is customers.id, not companies.id.
 * Fail closed when mapping is missing or ambiguous (never pick arbitrary oldest).
 */

export type SupportNotifySkipReason =
  | "platform_company"
  | "no_customer_for_company"
  | "ambiguous_multi_customer"
  | "missing_company";

export type PresenceTenantResolveResult =
  | { ok: true; customerId: string; skipReason: null }
  | { ok: false; customerId: null; skipReason: SupportNotifySkipReason };

export function resolvePresenceTenantFromCompanyDetailed(input: {
  companyId: string;
  isPlatform: boolean;
  customers: Array<{ id: string; company_id: string; created_at?: string | null }>;
}): PresenceTenantResolveResult {
  if (!input.companyId) {
    return { ok: false, customerId: null, skipReason: "missing_company" };
  }
  if (input.isPlatform) {
    return { ok: false, customerId: null, skipReason: "platform_company" };
  }

  const matches = input.customers.filter((c) => c.company_id === input.companyId);

  if (matches.length === 0) {
    return { ok: false, customerId: null, skipReason: "no_customer_for_company" };
  }
  if (matches.length > 1) {
    return { ok: false, customerId: null, skipReason: "ambiguous_multi_customer" };
  }

  return { ok: true, customerId: matches[0]!.id, skipReason: null };
}

/** Null when skip — never returns an arbitrary oldest among many. */
export function resolvePresenceTenantFromCompany(input: {
  companyId: string;
  isPlatform: boolean;
  customers: Array<{ id: string; company_id: string; created_at?: string | null }>;
}): string | null {
  const result = resolvePresenceTenantFromCompanyDetailed(input);
  return result.ok ? result.customerId : null;
}

export function buildSupportPublicReplyNotifyMetadata(input: {
  ticketId: string;
  companyId: string;
  appMessageId: string;
  platformMessageId: string;
}): Record<string, string> {
  return {
    event_key: "support_public_reply",
    ticket_id: input.ticketId,
    company_id: input.companyId,
    app_message_id: input.appMessageId,
    platform_message_id: input.platformMessageId,
    source: "platform_support_send_public_reply",
  };
}

export function supportNotifyDeepLink(ticketId: string): string {
  return `/app/support/requests/${ticketId}`;
}

/** Fixture chain steps for local multi-tenant / guest / note proofs (no Production writes). */
export type SupportNotifyChainFixture = {
  id: string;
  companyId: string;
  isPlatform: boolean;
  customers: Array<{ id: string; company_id: string }>;
  visibility: "customer_visible" | "internal_note";
  expectNotify: boolean;
  expectSkipReason: SupportNotifySkipReason | null;
};

export const SUPPORT_NOTIFY_CHAIN_FIXTURES: readonly SupportNotifyChainFixture[] = [
  {
    id: "unique-customer-app-tenant",
    companyId: "co-app",
    isPlatform: false,
    customers: [{ id: "cu-app", company_id: "co-app" }],
    visibility: "customer_visible",
    expectNotify: true,
    expectSkipReason: null,
  },
  {
    id: "ambiguous-multi-customer",
    companyId: "co-multi",
    isPlatform: false,
    customers: [
      { id: "cu-a", company_id: "co-multi" },
      { id: "cu-b", company_id: "co-multi" },
    ],
    visibility: "customer_visible",
    expectNotify: false,
    expectSkipReason: "ambiguous_multi_customer",
  },
  {
    id: "missing-customer",
    companyId: "co-empty",
    isPlatform: false,
    customers: [],
    visibility: "customer_visible",
    expectNotify: false,
    expectSkipReason: "no_customer_for_company",
  },
  {
    id: "platform-guest-skip",
    companyId: "co-platform",
    isPlatform: true,
    customers: [{ id: "cu-platform", company_id: "co-platform" }],
    visibility: "customer_visible",
    expectNotify: false,
    expectSkipReason: "platform_company",
  },
  {
    id: "internal-note-never-notify",
    companyId: "co-app",
    isPlatform: false,
    customers: [{ id: "cu-app", company_id: "co-app" }],
    visibility: "internal_note",
    expectNotify: false,
    expectSkipReason: null,
  },
  {
    id: "cross-tenant-isolation",
    companyId: "co-a",
    isPlatform: false,
    customers: [
      { id: "cu-a", company_id: "co-a" },
      { id: "cu-b", company_id: "co-b" },
    ],
    visibility: "customer_visible",
    expectNotify: true,
    expectSkipReason: null,
  },
];

export function evaluateSupportNotifyChainFixture(
  fixture: SupportNotifyChainFixture,
): { wouldNotify: boolean; skipReason: SupportNotifySkipReason | null; customerId: string | null } {
  if (fixture.visibility === "internal_note") {
    return { wouldNotify: false, skipReason: null, customerId: null };
  }
  const resolved = resolvePresenceTenantFromCompanyDetailed({
    companyId: fixture.companyId,
    isPlatform: fixture.isPlatform,
    customers: fixture.customers,
  });
  return {
    wouldNotify: resolved.ok,
    skipReason: resolved.skipReason,
    customerId: resolved.customerId,
  };
}
