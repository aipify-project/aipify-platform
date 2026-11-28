/**
 * Support notify tenant resolution — mirrors SQL candidate v2.
 * Presence tenant_id is customers.id, not companies.id.
 */

export function resolvePresenceTenantFromCompany(input: {
  companyId: string;
  isPlatform: boolean;
  customers: Array<{ id: string; company_id: string; created_at?: string | null }>;
}): string | null {
  if (!input.companyId || input.isPlatform) return null;
  const matches = input.customers
    .filter((c) => c.company_id === input.companyId)
    .slice()
    .sort((a, b) => {
      const aMs = a.created_at ? Date.parse(a.created_at) : 0;
      const bMs = b.created_at ? Date.parse(b.created_at) : 0;
      return aMs - bMs;
    });
  return matches[0]?.id ?? null;
}

export function buildSupportPublicReplyNotifyMetadata(input: {
  ticketId: string;
  companyId: string;
  appMessageId: string;
  platformMessageId: string;
}): Record<string, string> {
  return {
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
