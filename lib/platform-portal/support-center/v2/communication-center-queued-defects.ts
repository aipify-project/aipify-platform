/**
 * Registered Communication Center defects — preserved for the next collective
 * Communication Center job. Support Center V2 must not claim these fixed.
 */

export const COMMUNICATION_CENTER_QUEUED_JOB =
  "AIPIFY_COMMUNICATION_CENTER_V1-Agent3" as const;

export type QueuedCommunicationDefect = {
  id: string;
  summary: string;
  status: "queued_for_communication_center";
};

export const COMMUNICATION_CENTER_QUEUED_DEFECTS: readonly QueuedCommunicationDefect[] =
  [
    {
      id: "CC-D01",
      summary: "Feedback form cannot send.",
      status: "queued_for_communication_center",
    },
    {
      id: "CC-D02",
      summary: "Notifications hang.",
      status: "queued_for_communication_center",
    },
    {
      id: "CC-D03",
      summary: "Reading a notification does not clear the unread indicator.",
      status: "queued_for_communication_center",
    },
    {
      id: "CC-D04",
      summary: "Full communication review across all panels is required.",
      status: "queued_for_communication_center",
    },
  ] as const;

export function listQueuedCommunicationCenterDefects(): readonly QueuedCommunicationDefect[] {
  return COMMUNICATION_CENTER_QUEUED_DEFECTS;
}
