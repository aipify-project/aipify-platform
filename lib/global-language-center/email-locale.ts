/**
 * Email / notification recipient locale resolution.
 * Never use the sender's UI locale as the automatic recipient language.
 */

import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { resolveGlobalLocaleDefinition, type LocaleRegistryOptions } from "./locale-registry";

export type EmailLocalePriorityInput = {
  /** Explicit recipient preference (highest). */
  recipientPreferredLocale?: string | null;
  /** Approved organization / tenant default policy. */
  organizationDefaultLocale?: string | null;
  /** Message family fallback when no preference exists. */
  messageFamilyFallbackLocale?: string | null;
  /** Absolute last resort — always English unless overridden in options. */
  systemFallbackLocale?: string | null;
  /** Sender UI locale — recorded for audit only; never selected automatically. */
  senderUiLocale?: string | null;
  localeOptions?: LocaleRegistryOptions;
};

export type EmailLocaleResolution = {
  localeId: string;
  source:
    | "recipient_preference"
    | "organization_default"
    | "message_family_fallback"
    | "system_fallback";
  rejectedSenderUiLocale: boolean;
};

export function resolveEmailRecipientLocale(
  input: EmailLocalePriorityInput,
): EmailLocaleResolution {
  const tryResolve = (value: string | null | undefined) =>
    resolveGlobalLocaleDefinition(value, input.localeOptions)?.id ?? null;

  const recipient = tryResolve(input.recipientPreferredLocale);
  if (recipient) {
    return {
      localeId: recipient,
      source: "recipient_preference",
      rejectedSenderUiLocale: Boolean(input.senderUiLocale),
    };
  }

  const organization = tryResolve(input.organizationDefaultLocale);
  if (organization) {
    return {
      localeId: organization,
      source: "organization_default",
      rejectedSenderUiLocale: Boolean(input.senderUiLocale),
    };
  }

  const family = tryResolve(input.messageFamilyFallbackLocale);
  if (family) {
    return {
      localeId: family,
      source: "message_family_fallback",
      rejectedSenderUiLocale: Boolean(input.senderUiLocale),
    };
  }

  const system =
    tryResolve(input.systemFallbackLocale) ??
    tryResolve(DEFAULT_LOCALE) ??
    DEFAULT_LOCALE;

  return {
    localeId: system,
    source: "system_fallback",
    rejectedSenderUiLocale: Boolean(input.senderUiLocale),
  };
}
