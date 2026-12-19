import {
  resolveSellerAipifyLifecycle,
  type SellerAipifyLifecycleState,
} from "@/lib/sales-partner-commercial-product/seller-aipify-lifecycle";

export type AppGrowthSellerCardKind =
  | "recruit"
  | "pending"
  | "academy"
  | "active"
  | "blocked"
  | "unavailable";

export function appGrowthSellerCardKind(
  state: SellerAipifyLifecycleState,
): AppGrowthSellerCardKind {
  if (state === "not_applied") return "recruit";
  if (state === "application_pending") return "pending";
  if (state === "approved_not_certified") return "academy";
  if (state === "fully_eligible") return "active";
  if (state === "suspended_or_revoked") return "blocked";
  return "unavailable";
}

export function resolveAppGrowthSellerState(input: {
  partnerStatus: string | null;
  sellerAccessAllowed: boolean;
  sellerAccessUnavailable: boolean;
}): SellerAipifyLifecycleState {
  if (input.sellerAccessUnavailable) return "temporarily_unavailable";
  if (input.sellerAccessAllowed) {
    return resolveSellerAipifyLifecycle({
      partnerStatus: input.partnerStatus ?? "active",
      hasEligibleProductLink: true,
    });
  }
  return resolveSellerAipifyLifecycle({ partnerStatus: input.partnerStatus });
}
