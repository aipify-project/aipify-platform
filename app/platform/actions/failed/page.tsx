import { redirect } from "next/navigation";

export default function PlatformActionsFailedRedirectPage() {
  redirect("/platform/operations/actions?view=followup");
}
