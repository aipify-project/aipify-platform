/**
 * Clarify Agent 3 V14 vs Agent 4 Production merchant activation for
 * SHARED_MARKETING_PUBLISH_ACTIVATED — one authoritative resolver, no parallel gate.
 */

import { SHARED_MARKETING_PUBLISH_ACTIVATED } from "@/lib/shared-marketing/channel-formats";
import {
  AIPIFY_PRODUCTION_MERCHANT_GATES_ENV,
  resolveMerchantStagingGate,
} from "@/lib/sales-partner-commercial-product/staging-activation-gates";

export const SHARED_MARKETING_PUBLISH_AUTHORITATIVE_RESOLVER =
  "resolveMerchantStagingGate(SHARED_MARKETING_PUBLISH_ACTIVATED)" as const;

export const SHARED_MARKETING_NOTICE_DELIVERY =
  "deliverSharedMarketingPublicationNotices" as const;

/**
 * V14 Agent 3 reported compile-time default false correctly for that job.
 * Agent 4 Production Y1–Y10 activates via AIPIFY_PRODUCTION_MERCHANT_GATES=1
 * + named env SHARED_MARKETING_PUBLISH_ACTIVATED=true on the same resolver.
 * Do not create a second publish flag in Support Center.
 */
export function explainSharedMarketingPublishGateAuthority(): {
  resolver: typeof SHARED_MARKETING_PUBLISH_AUTHORITATIVE_RESOLVER;
  noticeDelivery: typeof SHARED_MARKETING_NOTICE_DELIVERY;
  compileTimeDefault: false;
  runtimeActivated: boolean;
  productionMasterEnv: typeof AIPIFY_PRODUCTION_MERCHANT_GATES_ENV;
  parallelGateAllowed: false;
  v14ReportNote: string;
} {
  const runtimeActivated = resolveMerchantStagingGate(
    "SHARED_MARKETING_PUBLISH_ACTIVATED",
    false,
  );
  return {
    resolver: SHARED_MARKETING_PUBLISH_AUTHORITATIVE_RESOLVER,
    noticeDelivery: SHARED_MARKETING_NOTICE_DELIVERY,
    compileTimeDefault: false,
    runtimeActivated,
    productionMasterEnv: AIPIFY_PRODUCTION_MERCHANT_GATES_ENV,
    parallelGateAllowed: false,
    v14ReportNote:
      "V14 Agent 3 left compile-time default false and did not flip this gate. Agent 4 Production activation uses the authoritative env resolver; Support Center must consume SHARED_MARKETING_PUBLISH_ACTIVATED / deliverSharedMarketingPublicationNotices only — never a parallel publish gate.",
  };
}

/** Re-export current module constant for callers that only need the boolean. */
export function getSharedMarketingPublishActivated(): boolean {
  return SHARED_MARKETING_PUBLISH_ACTIVATED;
}
