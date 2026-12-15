import { redirect } from "next/navigation";
import { resolveMasterEnginesRedirect } from "@/lib/platform/control-center";

/**
 * Deep-link compatibility: Master Engines → Enterprise Control Center engines tab.
 * Inventory API at GET /api/platform/master-registry/inventory remains unchanged.
 */
export default function PlatformMasterEngineInventoryRedirectPage() {
  redirect(resolveMasterEnginesRedirect());
}
