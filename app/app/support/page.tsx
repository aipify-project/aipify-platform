import { redirect } from "next/navigation";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

/** Support hub — default to Admin Kundeservice list (canonical tickets route). */
export default function SupportHubPage() {
  redirect(FOUNDATION_NAV_BINDINGS.supportTickets);
}
