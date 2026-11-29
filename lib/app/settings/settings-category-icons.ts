import type { OperativeSettingsCategoryId } from "@/lib/app/settings/operative-settings";

/** Lucide icon names resolved in the settings hub UI. */
export type SettingsCategoryIconId =
  | "profile"
  | "security"
  | "billing"
  | "integrations"
  | "privacy"
  | "developer";

export const SETTINGS_CATEGORY_ICONS: Record<
  OperativeSettingsCategoryId,
  SettingsCategoryIconId
> = {
  companyProfile: "profile",
  accountSecurity: "security",
  billingSubscription: "billing",
  integrations: "integrations",
  privacy: "privacy",
  developerAccess: "developer",
};
