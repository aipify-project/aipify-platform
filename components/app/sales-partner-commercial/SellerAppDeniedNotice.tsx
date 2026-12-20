import { AipifySystemNotice } from "@/components/ui/aipify-system-notice";
import type { SystemNoticeStatus } from "@/lib/system-notice/types";

/**
 * Seller APP denial stays on the white APP surface.
 * The shared notice full-page canvas is beige and is not used here.
 */
export function SellerAppDeniedNotice({ status }: { status: SystemNoticeStatus }) {
  return (
    <div className="min-h-screen bg-white">
      <AipifySystemNotice status={status} fullPage={false} />
    </div>
  );
}
