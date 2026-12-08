/**
 * Configurable authorized recipients — never hardcode owner identity or email.
 * Resolution is permission-controlled via Platform role + preference rows.
 */

export const OPERATIONAL_RECIPIENT_ROLES = [
  "platform_super_admin",
  "platform_support",
  "platform_operations",
  "platform_finance_ops",
] as const;

export type OperationalRecipientRole = (typeof OPERATIONAL_RECIPIENT_ROLES)[number];

export type OperationalRecipientPreference = {
  /** Opaque user id — never an email in contracts. */
  userRef: string;
  roles: ReadonlyArray<OperationalRecipientRole>;
  channels: {
    platform: boolean;
    push: boolean;
    email: boolean;
  };
  /** Locale preference for notification copy. */
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  /** Minimum severity this recipient accepts. */
  minSeverity: "critical" | "warning" | "informational";
};

export type OperationalRecipientResolution =
  | {
      ok: true;
      recipients: OperationalRecipientPreference[];
      source: "platform_preferences";
    }
  | {
      ok: false;
      reason: "no_authorized_recipients" | "core_not_applied" | "forbidden";
    };

const SEVERITY_RANK = {
  informational: 1,
  warning: 2,
  critical: 3,
} as const;

export function recipientAcceptsSeverity(
  pref: OperationalRecipientPreference,
  severity: keyof typeof SEVERITY_RANK,
): boolean {
  return SEVERITY_RANK[severity] >= SEVERITY_RANK[pref.minSeverity];
}

/**
 * Filter configured recipients. Empty input → honest denial (never invent owner).
 */
export function resolveOperationalRecipients(input: {
  configured: OperationalRecipientPreference[] | null | undefined;
  severity: keyof typeof SEVERITY_RANK;
  channel: "platform" | "push" | "email";
}): OperationalRecipientResolution {
  const list = Array.isArray(input.configured) ? input.configured : [];
  if (list.length === 0) {
    return { ok: false, reason: "no_authorized_recipients" };
  }
  const recipients = list.filter(
    (row) =>
      row.userRef.trim().length > 0 &&
      row.roles.length > 0 &&
      recipientAcceptsSeverity(row, input.severity) &&
      row.channels[input.channel] === true,
  );
  if (recipients.length === 0) {
    return { ok: false, reason: "no_authorized_recipients" };
  }
  return { ok: true, recipients, source: "platform_preferences" };
}

/** Guard: reject any attempt to inject a literal mailbox into contracts. */
export function assertNoHardcodedMailbox(value: string): void {
  if (value.includes("@")) {
    throw new Error("operational_recipient_mailbox_forbidden_in_contract");
  }
}
