/**
 * Registered Communication Center defects.
 * Ordinary P0 code fixes ship in Communication Center V1; Core SQL items stay YES-gated.
 */

export const COMMUNICATION_CENTER_QUEUED_JOB =
  "AIPIFY_COMMUNICATION_CENTER_V1-Agent3" as const;

export type QueuedCommunicationDefectStatus =
  | "queued_for_communication_center"
  | "ordinary_code_fix_shipped"
  | "requires_core_yes"
  | "review_in_progress";

export type QueuedCommunicationDefect = {
  id: string;
  summary: string;
  status: QueuedCommunicationDefectStatus;
};

export const COMMUNICATION_CENTER_QUEUED_DEFECTS: readonly QueuedCommunicationDefect[] =
  [
    {
      id: "CC-D01",
      summary: "Feedback form cannot send.",
      status: "requires_core_yes",
    },
    {
      id: "CC-D02",
      summary: "Notifications hang.",
      status: "ordinary_code_fix_shipped",
    },
    {
      id: "CC-D03",
      summary: "Reading a notification does not clear the unread indicator.",
      status: "ordinary_code_fix_shipped",
    },
    {
      id: "CC-D04",
      summary: "Full communication review across all panels is required.",
      status: "review_in_progress",
    },
  ] as const;

export function listQueuedCommunicationCenterDefects(): readonly QueuedCommunicationDefect[] {
  return COMMUNICATION_CENTER_QUEUED_DEFECTS;
}
