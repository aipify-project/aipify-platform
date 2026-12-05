import { redirect } from "next/navigation";

export default function PlatformActionsPendingRedirectPage() {
  redirect("/platform/operations/actions?view=pending");
}
