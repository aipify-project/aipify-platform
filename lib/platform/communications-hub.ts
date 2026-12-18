/**
 * Platform Communications hub IA (Agent 3 V7).
 * Links existing Support / Email Studio / Control Center / Language — no duplicate sidebar.
 */

export const COMMUNICATIONS_HUB_VERSION = "1.0.0" as const;

export const COMMUNICATIONS_HUB_TABS = [
  "overview",
  "inbox",
  "sent",
  "templates",
  "campaigns",
  "automation",
  "statistics",
  "settings",
] as const;

export type CommunicationsHubTab = (typeof COMMUNICATIONS_HUB_TABS)[number];

export type CommunicationsHubLink = {
  tab: CommunicationsHubTab;
  href: string;
  labelKey: string;
  descriptionKey: string;
};

/** Canonical hub destinations — reuse existing routes only. */
export const COMMUNICATIONS_HUB_LINKS: readonly CommunicationsHubLink[] = [
  {
    tab: "overview",
    href: "/platform/communications",
    labelKey: "platform.communications.hub.overview",
    descriptionKey: "platform.communications.hub.overviewHint",
  },
  {
    tab: "inbox",
    href: "/platform/support",
    labelKey: "platform.communications.hub.inbox",
    descriptionKey: "platform.communications.hub.inboxHint",
  },
  {
    tab: "sent",
    href: "/platform/communications/announcement-center",
    labelKey: "platform.communications.hub.sent",
    descriptionKey: "platform.communications.hub.sentHint",
  },
  {
    tab: "templates",
    href: "/platform/communications/email-studio",
    labelKey: "platform.communications.hub.templates",
    descriptionKey: "platform.communications.hub.templatesHint",
  },
  {
    tab: "campaigns",
    href: "/platform/communications/email-studio#marketing-center",
    labelKey: "platform.communications.hub.campaigns",
    descriptionKey: "platform.communications.hub.campaignsHint",
  },
  {
    tab: "automation",
    href: "/platform/control-center?tab=activity",
    labelKey: "platform.communications.hub.automation",
    descriptionKey: "platform.communications.hub.automationHint",
  },
  {
    tab: "statistics",
    href: "/platform/control-center?tab=costs",
    labelKey: "platform.communications.hub.statistics",
    descriptionKey: "platform.communications.hub.statisticsHint",
  },
  {
    tab: "settings",
    href: "/platform/communications?tab=settings",
    labelKey: "platform.communications.hub.settings",
    descriptionKey: "platform.communications.hub.settingsHint",
  },
] as const;

export function parseCommunicationsHubTab(
  raw: string | null | undefined,
): CommunicationsHubTab {
  if (raw && (COMMUNICATIONS_HUB_TABS as readonly string[]).includes(raw)) {
    return raw as CommunicationsHubTab;
  }
  return "overview";
}
