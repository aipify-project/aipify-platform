import { redirect } from "next/navigation";

export default function PlatformActionsApprovedRedirectPage() {
  redirect("/platform/operations/actions?view=approved");
}
