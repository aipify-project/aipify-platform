import { redirect } from "next/navigation";

export default function PlatformActionsRedirectPage() {
  redirect("/platform/operations/actions?view=pending");
}
