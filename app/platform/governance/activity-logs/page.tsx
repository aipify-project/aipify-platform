import { redirect } from "next/navigation";

/**
 * Legacy Activity Logs placeholder → canonical Operations event history.
 * Existing Action Center / audit RPCs remain the source of truth.
 */
export default function PlatformActivityLogsPage() {
  redirect("/platform/operations/audit-logs");
}
