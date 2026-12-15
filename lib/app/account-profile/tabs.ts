export const ACCOUNT_PROFILE_TABS = [
  "personal",
  "company",
  "relationship",
  "payout",
  "security",
] as const;

export type AccountProfileTab = (typeof ACCOUNT_PROFILE_TABS)[number];

export function parseAccountProfileTab(
  value: string | null | undefined,
  options?: { allowPayout?: boolean },
): AccountProfileTab {
  const tab = ACCOUNT_PROFILE_TABS.includes(value as AccountProfileTab)
    ? (value as AccountProfileTab)
    : "personal";
  if (tab === "payout" && options?.allowPayout !== true) return "personal";
  return tab;
}

/** Tabs shown in the UI — payout only for authorized sellers. */
export function visibleAccountProfileTabs(allowPayout: boolean): AccountProfileTab[] {
  return ACCOUNT_PROFILE_TABS.filter((tab) => tab !== "payout" || allowPayout);
}
