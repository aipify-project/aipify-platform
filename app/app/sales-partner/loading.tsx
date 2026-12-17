import { AipifyLoader } from "@/components/ui/aipify-loader";

/**
 * Soft-navigation placeholder for Sales Partner routes — animation only.
 * Gate/page work is bounded by commercial + portal timeouts so this cannot
 * remain the only content for minutes.
 */
export default function SalesPartnerSegmentLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
      <AipifyLoader centered size="sm" />
      <span className="sr-only">Aipify</span>
    </div>
  );
}
