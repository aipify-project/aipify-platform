import { redirect } from "next/navigation";
import { SUPPORT_CREATE_HREF } from "@/lib/app-portal/support-history";

export default function SupportContactPage() {
  redirect(SUPPORT_CREATE_HREF);
}
