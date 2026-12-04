/**
 * Shared marketing + merchant journey E2E matrix — prepare only.
 * No fixture mutations, SQL, or flag flips from this module.
 */

export type E2ECaseStatus = "prepare_only" | "blocked_needs_yes" | "code_contract";

export type E2ECase = {
  id: string;
  title: string;
  programs: Array<"tenant_commercial" | "growth_partners_csp" | "aipify_owned">;
  negatives?: boolean;
  status: E2ECaseStatus;
  blocker?: string;
};

/** Synthetic fixture IDs reserved for Staging YES — do not create until authorized. */
export const STAGING_E2E_FIXTURE_IDS = {
  tenantAOrg: "00000000-0000-4000-8000-00000000a001",
  tenantBOrg: "00000000-0000-4000-8000-00000000b002",
  merchantProgramA: "00000000-0000-4000-8000-00000000p001",
  growthPartnersProgram: "00000000-0000-4000-8000-00000000p0gp",
  sellerMembershipA: "00000000-0000-4000-8000-00000000s001",
  suspendedSellerMembership: "00000000-0000-4000-8000-00000000s099",
  packageDraft: "00000000-0000-4000-8000-00000000k001",
  packagePublished: "00000000-0000-4000-8000-00000000k002",
  packageWithdrawn: "00000000-0000-4000-8000-00000000k003",
  syntheticPaymentEvent: "local_fixture:payment:v5:001",
  syntheticRefundEvent: "local_fixture:refund:v5:001",
  idempotencyDuplicateKey: "e2e-v5-attr-dup-001",
} as const;

export const SHARED_MARKETING_E2E_CASES: readonly E2ECase[] = [
  {
    id: "E01",
    title: "Platform admin publishes Aipify package; Growth Partner sees it",
    programs: ["aipify_owned", "growth_partners_csp"],
    status: "blocked_needs_yes",
    blocker: "Y7 schema LIVE; apply V9 publish/storage SQL + flags + fixtures YES",
  },
  {
    id: "E02",
    title: "Merchant admin publishes package; merchant seller sees it",
    programs: ["tenant_commercial"],
    status: "blocked_needs_yes",
    blocker: "Y7 schema LIVE; apply V9 publish SQL + SHARED_MARKETING_* flags + fixtures YES",
  },
  {
    id: "E03",
    title: "Recruitment → application → approve → seller login → personal panel",
    programs: ["tenant_commercial"],
    status: "blocked_needs_yes",
    blocker: "Y1–Y7 LIVE; apply V9 operational writers SQL + application/seat/link flags + fixtures YES",
  },
  {
    id: "E04",
    title: "Draft invisible; withdraw removes list/detail/download after URL expiry",
    programs: ["tenant_commercial", "growth_partners_csp"],
    status: "blocked_needs_yes",
    blocker: "publish/withdraw RPCs + signed URL policy",
  },
  {
    id: "E05",
    title: "Cross-tenant/program denial; suspended deny; no public bucket",
    programs: ["tenant_commercial", "growth_partners_csp"],
    negatives: true,
    status: "code_contract",
  },
  {
    id: "E06",
    title: "Channel/format validation + locale + ready status; invalid format error",
    programs: ["tenant_commercial"],
    status: "code_contract",
  },
  {
    id: "E07",
    title: "Download original / copy text+link / share within real channel limits",
    programs: ["tenant_commercial"],
    status: "blocked_needs_yes",
    blocker: "storage signed URLs + published package rows",
  },
  {
    id: "E08",
    title: "Synthetic verified payment attribution + refund reverse; idempotent",
    programs: ["tenant_commercial"],
    status: "blocked_needs_yes",
    blocker: "conversion ingest + MERCHANT_CONVERSION_INGEST_ACTIVATED YES",
  },
  {
    id: "E09",
    title: "Publish notification bell + locale + deep link + dedupe; no email",
    programs: ["tenant_commercial", "growth_partners_csp"],
    status: "code_contract",
    blocker: "Agent 3 consumer; Agent 4 emits shape only",
  },
  {
    id: "E10",
    title: "Visual QA three surfaces desktop/mobile vs design refs",
    programs: ["tenant_commercial", "growth_partners_csp", "aipify_owned"],
    status: "blocked_needs_yes",
    blocker: "VISUAL_QA_BLOCKED — authorized owner session required",
  },
] as const;

export type ChannelReadyInput = {
  packageStatus: "draft" | "published" | "withdrawn";
  formatValidated: boolean;
  channelSupportedByAsset: boolean;
  approvedCopyPresent: boolean;
  sellerEligible: boolean;
  sellerSuspended: boolean;
};

/**
 * Channel-ready = format-validated + published + placement-fit + eligible seller.
 * Never means external ad-network approval or automatic posting.
 */
export function evaluateChannelReady(input: ChannelReadyInput): {
  ready: boolean;
  reason:
    | "ready"
    | "draft_hidden"
    | "withdrawn"
    | "format_invalid"
    | "channel_mismatch"
    | "copy_missing"
    | "seller_ineligible"
    | "seller_suspended";
} {
  if (input.sellerSuspended) return { ready: false, reason: "seller_suspended" };
  if (!input.sellerEligible) return { ready: false, reason: "seller_ineligible" };
  if (input.packageStatus === "draft") return { ready: false, reason: "draft_hidden" };
  if (input.packageStatus === "withdrawn") return { ready: false, reason: "withdrawn" };
  if (!input.formatValidated) return { ready: false, reason: "format_invalid" };
  if (!input.channelSupportedByAsset) return { ready: false, reason: "channel_mismatch" };
  if (!input.approvedCopyPresent) return { ready: false, reason: "copy_missing" };
  return { ready: true, reason: "ready" };
}

export const API_ERROR_CODES = {
  unauthorized: "unauthorized",
  forbidden_cross_tenant: "forbidden_cross_tenant",
  forbidden_cross_program: "forbidden_cross_program",
  seller_suspended: "seller_suspended",
  package_not_found: "package_not_found",
  package_not_published: "package_not_published",
  package_withdrawn: "package_withdrawn",
  invalid_format: "invalid_format",
  invalid_mime: "invalid_mime",
  dimension_mismatch: "dimension_mismatch",
  writer_not_activated: "shared_marketing_writer_not_activated",
  storage_not_activated: "shared_marketing_storage_not_activated",
  publish_not_activated: "shared_marketing_publish_not_activated",
  signed_url_expired: "signed_url_expired",
  duplicate_attribution: "duplicate_attribution",
} as const;
