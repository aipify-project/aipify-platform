/**
 * Canonical delivery bridge after a committed shared-marketing publish.
 * Plans notices, maps them to Presence args, and optionally writes via a
 * caller-supplied recorder. Fail-closed while publish is off. No email.
 */
import { SHARED_MARKETING_PUBLISH_ACTIVATED } from "./channel-formats";
import {
  planSharedMarketingPublicationNotifications,
  type PublicationNotice,
  type PublicationPlan,
  type PublicationSellerRecipient,
} from "./publication-notification";
import {
  buildPresenceArgsFromPublicationNotice,
  partitionNoticesByProgram,
  type PresenceNotificationWriteArgs,
} from "./presence-notification-adapter";
import type { SharedMarketingPublishEvent } from "./channel-formats";

export type PublicationNoticeDeliveryResult =
  | {
      ok: true;
      notices: PublicationNotice[];
      presenceArgs: PresenceNotificationWriteArgs[];
      written: number;
      skippedDuplicates: number;
    }
  | { ok: false; reason: string };

export type PresenceNotificationRecorder = (
  args: PresenceNotificationWriteArgs,
) => Promise<{ id: string | null; duplicate?: boolean }>;

/**
 * Build and optionally deliver publication notices for one committed event.
 * `tenantIdForBell` must be the recipient Presence tenant (customer id), resolved
 * server-side — never from the client body.
 */
export async function deliverSharedMarketingPublicationNotices(input: {
  event: SharedMarketingPublishEvent | null;
  publicationStatus: "draft" | "published" | "withdrawn";
  committed: boolean;
  recipients: readonly PublicationSellerRecipient[];
  alreadyDeliveredKeys?: readonly string[];
  publishActivated?: boolean;
  /** Map sellerId → Presence tenant id. Missing mapping skips that notice. */
  resolveTenantIdForSeller: (sellerId: string, programKind: string) => string | null;
  recorder?: PresenceNotificationRecorder;
}): Promise<PublicationNoticeDeliveryResult> {
  const activated = input.publishActivated ?? SHARED_MARKETING_PUBLISH_ACTIVATED;
  const plan: PublicationPlan = planSharedMarketingPublicationNotifications({
    event: input.event,
    publicationStatus: input.publicationStatus,
    committed: input.committed,
    recipients: input.recipients,
    alreadyDeliveredKeys: input.alreadyDeliveredKeys,
    publishActivated: activated,
  });
  if (!plan.ok) return { ok: false, reason: plan.reason };

  const presenceArgs: PresenceNotificationWriteArgs[] = [];
  for (const notice of plan.notices) {
    const tenantId = input.resolveTenantIdForSeller(notice.sellerId, notice.programKind);
    if (!tenantId) continue;
    presenceArgs.push(buildPresenceArgsFromPublicationNotice(notice, tenantId));
  }

  let written = 0;
  let skippedDuplicates = 0;
  if (input.recorder && activated && input.committed && input.publicationStatus === "published") {
    for (const args of presenceArgs) {
      const result = await input.recorder(args);
      if (result.duplicate) {
        skippedDuplicates += 1;
        continue;
      }
      if (result.id) written += 1;
    }
  }

  return {
    ok: true,
    notices: plan.notices,
    presenceArgs,
    written,
    skippedDuplicates,
  };
}

export function summarizePublicationDeliveryByProgram(
  notices: readonly PublicationNotice[],
): Record<string, number> {
  const parts = partitionNoticesByProgram(notices);
  const out: Record<string, number> = {};
  for (const [kind, list] of Object.entries(parts)) {
    out[kind] = list.length;
  }
  return out;
}
