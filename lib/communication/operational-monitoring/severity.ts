import type { PresenceNotificationLevel } from "@/lib/presence/notifications";
import type { OperationalSeverity } from "./events";

/** Map operational severity → existing Presence levels (no parallel severity system). */
export function operationalSeverityToPresenceLevel(
  severity: OperationalSeverity,
): PresenceNotificationLevel {
  switch (severity) {
    case "critical":
      return "critical";
    case "warning":
      return "action_required";
    case "informational":
    default:
      return "important";
  }
}
