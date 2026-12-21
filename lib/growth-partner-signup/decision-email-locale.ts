import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { isBcp47LocaleTagFormat } from "@/lib/platform-kompis/locale-contract";
import { resolveGpSellerEmailLocale } from "./confirmation-email";

function storedLocaleOrNull(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const token = raw.trim().toLowerCase().split(",")[0]?.split(";")[0]?.trim() ?? "";
  if (!token) return null;
  const base = token.split("-")[0] ?? "";
  const mapped = base === "nb" || base === "nn" ? "no" : base === "ua" ? "uk" : base;
  if (isCustomerActiveLocale(mapped) || isBcp47LocaleTagFormat(mapped)) {
    return resolveGpSellerEmailLocale(raw);
  }
  return null;
}

/**
 * Recipient locale for seller decision mail.
 * Uses stored application preference, then the recipient's APP preferred locale.
 * Never uses the deciding administrator's browser language.
 */
export function resolveRecipientDecisionEmailLocale(input: {
  applicationPreferredLocale?: string | null;
  userPreferredLocale?: string | null;
  organizationDefaultLanguage?: string | null;
}): string | null {
  return (
    storedLocaleOrNull(input.applicationPreferredLocale) ??
    storedLocaleOrNull(input.userPreferredLocale) ??
    storedLocaleOrNull(input.organizationDefaultLanguage)
  );
}

export async function loadPublicSellerDecisionEmailLocale(input: {
  profileId: string;
  applicationPreferredLocale?: string | null;
}): Promise<string> {
  const fromApplication = resolveRecipientDecisionEmailLocale({
    applicationPreferredLocale: input.applicationPreferredLocale,
  });
  if (fromApplication) return fromApplication;

  try {
    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("growth_partner_app_profiles")
      .select("auth_user_id, organization_id")
      .eq("id", input.profileId)
      .maybeSingle();

    let userPreferredLocale: string | null = null;
    const authUserId =
      profile && typeof profile.auth_user_id === "string" ? profile.auth_user_id : null;
    if (authUserId) {
      const { data: userRow, error } = await admin
        .from("users")
        .select("preferred_locale")
        .eq("auth_user_id", authUserId)
        .maybeSingle();
      if (!error && userRow && typeof userRow.preferred_locale === "string") {
        userPreferredLocale = userRow.preferred_locale;
      }
    }

    let organizationDefaultLanguage: string | null = null;
    const organizationId =
      profile && typeof profile.organization_id === "string" ? profile.organization_id : null;
    if (organizationId) {
      const { data: org } = await admin
        .from("organizations")
        .select("default_language")
        .eq("id", organizationId)
        .maybeSingle();
      if (org && typeof org.default_language === "string") {
        organizationDefaultLanguage = org.default_language;
      }
    }

    const resolved = resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: input.applicationPreferredLocale,
      userPreferredLocale,
      organizationDefaultLanguage,
    });
    if (resolved) return resolved;
  } catch {
    // Missing optional locale columns must not block delivery; last resort stays explicit.
  }

  return "en";
}
