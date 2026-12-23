/**
 * Remaining Connect + Wix operational readiness — honest matrix, no LIVE claims.
 */

import { CONNECT_PROVIDER_READINESS } from "../connect-readiness";
import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect";
import { WIX_BILLING_APPROVAL } from "@/lib/aipify-connect/wix-billing";

export type ConnectWixMatrixRow = {
  lane: string;
  codeReady: boolean;
  credentialsAuthorized: boolean;
  robotsActivated: boolean;
  liveRuntimeVerified: boolean;
  blockers: string[];
};

export function buildConnectWixOperationalMatrix() {
  const providers = CONNECT_PROVIDER_READINESS.map((p) => {
    const isWix = p.provider === "wix";
    const blockers: string[] = [];
    if (p.state !== "code_ready" && p.state !== "verified_runtime") {
      blockers.push(`state_${p.state}`);
    }
    if (CONNECT_ROBOTS_ACTIVATED) {
      blockers.push("robots_unexpectedly_on");
    } else {
      blockers.push("robots_off_pending_yes");
    }
    if (isWix) {
      if (!WIX_BILLING_APPROVAL.credentialsProvisionAuthorized) blockers.push("wix_credentials_yes");
      if (!WIX_BILLING_APPROVAL.liveWebhooksAuthorized) blockers.push("wix_webhooks_yes");
      if (!WIX_BILLING_APPROVAL.marketplacePublicationAuthorized) blockers.push("wix_marketplace_yes");
    }
    return {
      provider: p.provider,
      state: p.state,
      codeReady: p.state === "code_ready" || p.state === "verified_runtime",
      robotsActivated: CONNECT_ROBOTS_ACTIVATED,
      liveRuntimeVerified: false,
      blockers,
    };
  });

  const rows: ConnectWixMatrixRow[] = [
    {
      lane: "connect_direct_booking",
      codeReady: true,
      credentialsAuthorized: false,
      robotsActivated: CONNECT_ROBOTS_ACTIVATED,
      liveRuntimeVerified: false,
      blockers: ["robots_off_pending_yes", "provider_credential_yes", "durable_outbound_pending"],
    },
    {
      lane: "connect_direct_rental",
      codeReady: true,
      credentialsAuthorized: false,
      robotsActivated: CONNECT_ROBOTS_ACTIVATED,
      liveRuntimeVerified: false,
      blockers: ["robots_off_pending_yes", "rental_schema_pending_yes", "provider_credential_yes"],
    },
    {
      lane: "wix_billing",
      codeReady: true,
      credentialsAuthorized: Boolean(WIX_BILLING_APPROVAL.credentialsProvisionAuthorized),
      robotsActivated: CONNECT_ROBOTS_ACTIVATED,
      liveRuntimeVerified: Boolean(WIX_BILLING_APPROVAL.liveWebhooksAuthorized),
      blockers: [
        ...(WIX_BILLING_APPROVAL.credentialsProvisionAuthorized ? [] : ["wix_credentials_yes"]),
        ...(WIX_BILLING_APPROVAL.liveWebhooksAuthorized ? [] : ["wix_webhooks_yes"]),
        ...(WIX_BILLING_APPROVAL.marketplacePublicationAuthorized ? [] : ["wix_marketplace_yes"]),
      ],
    },
  ];

  return {
    contractId: "a5_connect_wix_operational_readiness_v7b" as const,
    robotsActivated: CONNECT_ROBOTS_ACTIVATED,
    wixCaseId: WIX_BILLING_APPROVAL.caseId ?? null,
    wixLiveActivationAuthorized: Boolean(WIX_BILLING_APPROVAL.liveActivationAuthorized),
    providers,
    rows,
    remainingOwnerYes: [
      "CONNECT_ROBOTS_ACTIVATION",
      "WIX_CREDENTIALS",
      "WIX_LIVE_WEBHOOKS",
      "WIX_MARKETPLACE_LIVE",
    ] as const,
    note: "Code contracts ready; no Connect robots or Wix LIVE without exact owner YES.",
  };
}
