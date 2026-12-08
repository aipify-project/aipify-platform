/**
 * Shared communication settings extensions (Agent 3).
 * Mandatory operational alerts stay separate from optional marketing.
 * Consent / unsubscribe apply to marketing only.
 */

export const COMMUNICATION_SETTING_CHANNELS = [
  "platform",
  "push",
  "email",
  "sound",
] as const;

export type CommunicationSettingChannel = (typeof COMMUNICATION_SETTING_CHANNELS)[number];

export type SharedCommunicationSettings = {
  /** Opaque authorized recipient user refs — never hardcoded mailboxes. */
  authorizedRecipientUserRefs: string[];
  channelPreferences: Record<CommunicationSettingChannel, boolean>;
  pushPermissionStatus: "unsupported" | "default" | "granted" | "denied" | "unknown";
  notificationLocale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  emailTemplateLocale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  /** Tenant branding key from Product Center / company config. */
  companyBrandKey: string;
  operationalMinSeverity: "critical" | "warning" | "informational";
  /** Marketing optional — must respect consent. */
  marketingEmailOptIn: boolean;
  marketingUnsubscribed: boolean;
  failedDeliveryRetryEnabled: boolean;
  auditTrailEnabled: true;
};

export const DEFAULT_SHARED_COMMUNICATION_SETTINGS: SharedCommunicationSettings = {
  authorizedRecipientUserRefs: [],
  channelPreferences: {
    platform: true,
    push: false,
    email: false,
    sound: true,
  },
  pushPermissionStatus: "unknown",
  notificationLocale: "en",
  emailTemplateLocale: "en",
  companyBrandKey: "",
  operationalMinSeverity: "warning",
  marketingEmailOptIn: false,
  marketingUnsubscribed: false,
  failedDeliveryRetryEnabled: true,
  auditTrailEnabled: true,
};

export function maySendMarketingCommunication(
  settings: SharedCommunicationSettings,
): boolean {
  return (
    settings.marketingEmailOptIn === true &&
    settings.marketingUnsubscribed !== true &&
    settings.channelPreferences.email === true
  );
}

/** Mandatory operational alerts ignore marketing unsubscribe. */
export function maySendMandatoryOperationalAlert(
  settings: SharedCommunicationSettings,
  channel: "platform" | "push" | "email",
): boolean {
  if (settings.authorizedRecipientUserRefs.length === 0) return false;
  return settings.channelPreferences[channel] === true;
}
