import { redirect } from "next/navigation";

export default function PlatformActionsExecutedRedirectPage() {
  redirect("/platform/operations/audit-logs");
}
