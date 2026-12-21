import type { Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";

export type TenantSellerMessagesPanelLabels = {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyBody: string;
  sellerEmptyBody: string;
  askKompis: string;
  loadError: string;
  retry: string;
  unreadBadge: string;
  composePlaceholder: string;
  send: string;
  sending: string;
  recordedHint: string;
  noProgram: string;
  licensePending: string;
  kpiUnread: string;
  kpiAwaiting: string;
  kpiConversations: string;
  kpiSellers: string;
  kpiAnnouncements: string;
  kpiUnavailable: string;
  newMessage: string;
  newMessageHint: string;
  newAnnouncement: string;
  sellerGroups: string;
  corePendingHint: string;
  cancelCompose: string;
  subjectPlaceholder: string;
  announcementsUnavailable: string;
  sellersUnavailable: string;
  announcementsCountUnavailable: string;
  statusUnread: string;
  statusRead: string;
  folderAnnouncements: string;
  folderDrafts: string;
  folderScheduled: string;
  folders: Record<"inbox" | "sent" | "archive" | "trash", string>;
  actions: Record<"restore" | "archive" | "remove" | "markRead", string>;
  delivery: Record<"recorded" | "delivered" | "read" | "unknown", string>;
  errors: {
    unavailable: string;
    forbidden: string;
    emptyBody: string;
  };
};

function str(v: unknown, fallback: string): string {
  return typeof v === "string" && v.trim() ? v.trim() : fallback;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export async function getTenantSellerMessagesPanelLabels(
  locale: Locale,
): Promise<TenantSellerMessagesPanelLabels> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["core", "portalStructure"]);
  const customerApp = asRecord((dict as { customerApp?: unknown }).customerApp);
  const root = asRecord(
    customerApp.tenantSellerMessages ??
      (dict as { tenantSellerMessages?: unknown }).tenantSellerMessages,
  );
  const knowledge = asRecord(asRecord(customerApp.portalStructure).knowledge);
  const errors = asRecord(root.errors);
  const folders = asRecord(root.folders);
  const actions = asRecord(root.actions);
  const delivery = asRecord(root.delivery);
  const panel = asRecord(root.panel);

  return {
    title: str(panel.title, "Communication Center"),
    subtitle: str(panel.subtitle, "Stay in touch with your seller team."),
    emptyTitle: str(panel.emptyTitle, "No messages yet"),
    emptyBody: str(panel.emptyBody, "Start a conversation with an authorised seller."),
    sellerEmptyBody: str(
      panel.sellerEmptyBody,
      "When the recruiting company sends you a message, it appears here. You can reply when a conversation exists.",
    ),
    askKompis: str(knowledge.askCompanion, "Get help from Buddy"),
    loadError: str(panel.loadError, "Messages could not be loaded. Try again."),
    retry: str(panel.retry, "Try again"),
    unreadBadge: str(panel.unreadBadge, "Unread"),
    composePlaceholder: str(panel.composePlaceholder, "Write a message…"),
    send: str(panel.send, "Send"),
    sending: str(panel.sending, "Sending"),
    recordedHint: str(
      panel.recordedHint,
      "Saved in Aipify. Recorded is not the same as delivered or read.",
    ),
    noProgram: str(panel.noProgram, "No active programme is available for messaging."),
    licensePending: str(
      panel.licensePending,
      "Messaging opens after the commercial licence is active for this organisation.",
    ),
    kpiUnread: str(panel.kpiUnread, "Unread messages"),
    kpiAwaiting: str(panel.kpiAwaiting, "Awaiting reply"),
    kpiConversations: str(panel.kpiConversations, "Conversations"),
    kpiSellers: str(panel.kpiSellers, "Sellers"),
    kpiAnnouncements: str(panel.kpiAnnouncements, "Announcements"),
    kpiUnavailable: str(panel.kpiUnavailable, "Not available yet"),
    newMessage: str(panel.newMessage, "New message"),
    newMessageHint: str(
      panel.newMessageHint,
      "Choose an authorised active seller from your programme directory.",
    ),
    newAnnouncement: str(panel.newAnnouncement, "New announcement"),
    sellerGroups: str(panel.sellerGroups, "Seller groups"),
    corePendingHint: str(
      panel.corePendingHint,
      "Seller groups open when group messaging is activated for your organisation. Drafts and scheduled announcements stay in Communications.",
    ),
    cancelCompose: str(panel.cancelCompose, "Cancel"),
    subjectPlaceholder: str(panel.subjectPlaceholder, "Subject"),
    announcementsUnavailable: str(
      panel.announcementsUnavailable,
      "Open Communications to publish company announcements to your sellers.",
    ),
    sellersUnavailable: str(
      panel.sellersUnavailable,
      "Seller count opens with the authoritative directory.",
    ),
    announcementsCountUnavailable: str(
      panel.announcementsCountUnavailable,
      "Announcement counts appear when company announcements are available for this organisation.",
    ),
    statusUnread: str(panel.statusUnread, "Unread"),
    statusRead: str(panel.statusRead, "Read"),
    folderAnnouncements: str(panel.folderAnnouncements, "Announcements"),
    folderDrafts: str(panel.folderDrafts, "Drafts"),
    folderScheduled: str(panel.folderScheduled, "Scheduled"),
    folders: {
      inbox: str(folders.inbox, "Inbox"),
      sent: str(folders.sent, "Sent"),
      archive: str(folders.archive, "Archive"),
      trash: str(folders.trash, "Removed"),
    },
    actions: {
      restore: str(actions.restore, "Restore"),
      archive: str(actions.archive, "Archive"),
      remove: str(actions.remove, "Remove"),
      markRead: str(actions.markRead, "Mark as read"),
    },
    delivery: {
      recorded: str(delivery.recorded, "Recorded"),
      delivered: str(delivery.delivered, "Delivered"),
      read: str(delivery.read, "Read"),
      unknown: str(delivery.unknown, "Status unknown"),
    },
    errors: {
      unavailable: str(errors.unavailable, "Messaging is not available yet."),
      forbidden: str(errors.forbidden, "You do not have access to this conversation."),
      emptyBody: str(errors.emptyBody, "Write a message before sending."),
    },
  };
}
