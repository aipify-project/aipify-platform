/**
 * Platform announcement recipient preview — counts only, never PII.
 * Fail-closed: uniqueCount is null when a complete, proven count is unavailable.
 * Mass-send and email stay off.
 */

import type { TargetAudience } from "./constants";
import {
  audienceForBroadcastGroup,
  dedupeBroadcastRecipientIdentities,
  type BroadcastRecipientGroup,
} from "./broadcast-recipient-groups";

export type AnnouncementRecipientPreview = {
  group: BroadcastRecipientGroup;
  audience: TargetAudience | null;
  uniqueCount: number | null;
  droppedDuplicates: number;
  available: boolean;
  massSend: false;
  emailDeliveryAllowed: false;
};

export function buildAnnouncementRecipientPreview(input: {
  group: BroadcastRecipientGroup;
  available: boolean;
  recipients: Array<{ id?: string | null; email?: string | null }>;
}): AnnouncementRecipientPreview {
  const audience = audienceForBroadcastGroup(input.group);
  if (!input.available || !audience) {
    return {
      group: input.group,
      audience: null,
      uniqueCount: null,
      droppedDuplicates: 0,
      available: false,
      massSend: false,
      emailDeliveryAllowed: false,
    };
  }
  const deduped = dedupeBroadcastRecipientIdentities(input.recipients);
  return {
    group: input.group,
    audience,
    uniqueCount: deduped.uniqueCount,
    droppedDuplicates: deduped.droppedDuplicates,
    available: true,
    massSend: false,
    emailDeliveryAllowed: false,
  };
}

/** Both requires both planes; missing either plane yields unknown count. */
export function mergeBothRecipientPreviews(
  sellers: AnnouncementRecipientPreview,
  appCustomers: AnnouncementRecipientPreview,
): AnnouncementRecipientPreview {
  if (
    sellers.uniqueCount === null ||
    appCustomers.uniqueCount === null ||
    !sellers.available ||
    !appCustomers.available
  ) {
    return {
      group: "both",
      audience: "sellers_and_app_customers",
      uniqueCount: null,
      droppedDuplicates: 0,
      available: true,
      massSend: false,
      emailDeliveryAllowed: false,
    };
  }
  const combined = buildAnnouncementRecipientPreview({
    group: "both",
    available: true,
    recipients: [
      ...Array.from({ length: sellers.uniqueCount }, (_, i) => ({ id: `seller:${i}` })),
      ...Array.from({ length: appCustomers.uniqueCount }, (_, i) => ({ id: `customer:${i}` })),
    ],
  });
  return {
    ...combined,
    droppedDuplicates: sellers.droppedDuplicates + appCustomers.droppedDuplicates,
  };
}
