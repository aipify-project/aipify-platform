/**
 * One shared Core communication architecture — canonical sources.
 * Templates, language variants, and automation triggers must resolve here.
 * No parallel registries or monitoring engines.
 */

export type CanonicalCommunicationDomain =
  | "system_email_events"
  | "support_transactional"
  | "customer_lifecycle"
  | "seller_lifecycle"
  | "sales_partner_templates"
  | "email_studio"
  | "locale_register"
  | "operational_monitoring"
  | "shared_outbox";

export type CanonicalCommunicationSource = {
  domain: CanonicalCommunicationDomain;
  /** Single authoritative module path. */
  sourcePath: string;
  /** What this domain owns. */
  owns: string;
  /** Must not be duplicated elsewhere. */
  forbidsParallel: string;
  /** Future Aipify Connect / robot monitoring may read this tag. */
  connectMonitorTag: string;
};

/** Authoritative map — extend only when a domain is truly owned elsewhere. */
export const CANONICAL_COMMUNICATION_SOURCES: readonly CanonicalCommunicationSource[] = [
  {
    domain: "system_email_events",
    sourcePath: "lib/communication/shared-system-email-events.ts",
    owns: "Shared system email event keys + provider arm compile-time gate",
    forbidsParallel: "Alternate system event enums or second Resend identity",
    connectMonitorTag: "comm.system_email",
  },
  {
    domain: "support_transactional",
    sourcePath: "lib/platform-portal/support-center/email-transport.ts",
    owns: "Support public-reply send path (feature-gated)",
    forbidsParallel: "Bounded-transport substitute for ticket reply",
    connectMonitorTag: "comm.support_reply",
  },
  {
    domain: "customer_lifecycle",
    sourcePath: "lib/communication/customer-lifecycle-events.ts",
    owns: "Customer lifecycle catalog + payment/Stripe guards",
    forbidsParallel: "Hardcoded customer campaign lists",
    connectMonitorTag: "comm.customer_lifecycle",
  },
  {
    domain: "seller_lifecycle",
    sourcePath: "lib/communication/seller-lifecycle-events.ts",
    owns: "Seller lifecycle catalog + tenant brand requirement",
    forbidsParallel: "Hardcoded merchant mailboxes or product names",
    connectMonitorTag: "comm.seller_lifecycle",
  },
  {
    domain: "sales_partner_templates",
    sourcePath: "lib/sales-partner-commercial-product/email-templates.ts",
    owns: "Merchant Sales Partner template definitions",
    forbidsParallel: "Copied master templates per panel",
    connectMonitorTag: "comm.sales_partner_templates",
  },
  {
    domain: "email_studio",
    sourcePath: "lib/email-studio/",
    owns: "Email Studio contracts, persistence, Kompis assist drafts",
    forbidsParallel: "Second email editor runtime or provider client",
    connectMonitorTag: "comm.email_studio",
  },
  {
    domain: "locale_register",
    sourcePath: "lib/global-language-center/",
    owns: "Published locale/market register consumers for Platform Language Center",
    forbidsParallel: "Hardcoded seven-locale switchers as the active register",
    connectMonitorTag: "comm.locale_register",
  },
  {
    domain: "operational_monitoring",
    sourcePath: "lib/communication/operational-monitoring/",
    owns: "Ops alerts via Presence; severity, dedupe, cooldown, rate limits",
    forbidsParallel: "Parallel notification/monitoring engine",
    connectMonitorTag: "comm.ops_monitor",
  },
  {
    domain: "shared_outbox",
    sourcePath: "lib/communication/system-email-outbox.ts",
    owns: "Shared outbox lifecycle states (held/suppressed/queued)",
    forbidsParallel: "Per-feature outbox stores that bypass shared gates",
    connectMonitorTag: "comm.shared_outbox",
  },
] as const;

export function getCanonicalCommunicationSource(
  domain: CanonicalCommunicationDomain,
): CanonicalCommunicationSource | null {
  return CANONICAL_COMMUNICATION_SOURCES.find((row) => row.domain === domain) ?? null;
}

export function listConnectMonitorTags(): string[] {
  return CANONICAL_COMMUNICATION_SOURCES.map((row) => row.connectMonitorTag);
}

export function assertUniqueCanonicalDomains(): {
  ok: true;
  domainCount: number;
} | { ok: false; reason: string } {
  const seen = new Set<string>();
  for (const row of CANONICAL_COMMUNICATION_SOURCES) {
    if (seen.has(row.domain)) {
      return { ok: false, reason: `duplicate_domain:${row.domain}` };
    }
    seen.add(row.domain);
  }
  const tags = new Set<string>();
  for (const row of CANONICAL_COMMUNICATION_SOURCES) {
    if (tags.has(row.connectMonitorTag)) {
      return { ok: false, reason: `duplicate_connect_tag:${row.connectMonitorTag}` };
    }
    tags.add(row.connectMonitorTag);
  }
  return { ok: true, domainCount: CANONICAL_COMMUNICATION_SOURCES.length };
}
