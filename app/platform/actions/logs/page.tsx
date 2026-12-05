import { redirect } from "next/navigation";

export default function PlatformActionsLogsRedirectPage() {
  redirect("/platform/operations/audit-logs");
}
