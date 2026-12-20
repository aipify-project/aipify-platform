import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerRegistryCancelled } from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerSalesRightsGranted } from "@/lib/platform/public-seller-application-review";

const BLOCKED = new Set(["suspended", "rejected", "revoked", "cancelled", "inactive"]);

export function sellerApplicationStatusKey(profile: PublicSellerCanonicalProfile): string {
  if (publicSellerRegistryCancelled(profile)) return "cancelled";
  const status = (profile.partnerStatus ?? "pending").toLowerCase();
  return BLOCKED.has(status) ? status : status || "pending";
}

export function sellerApplicationPanelView(profile: PublicSellerCanonicalProfile) {
  const registryCancelled = publicSellerRegistryCancelled(profile);
  const blocked = BLOCKED.has((profile.partnerStatus ?? "").toLowerCase());
  return {
    partnerStatus: registryCancelled ? "cancelled" : profile.partnerStatus,
    certificationStatus: profile.certificationStatus,
    fullName: profile.fullName,
    companyName: profile.companyName,
    applicationReference: profile.applicationReference,
    registrationNumber: profile.registrationNumber,
    address: profile.address,
    phone: profile.phone,
    country: profile.country,
    website: profile.website,
    trainingProgressPct: profile.trainingProgressPct,
    registryCancelled,
    salesRightsOpen:
      !registryCancelled &&
      !blocked &&
      publicSellerSalesRightsGranted(profile.partnerStatus, profile.certificationStatus),
  };
}

export function publicSellerBlockedStatus(profile: PublicSellerCanonicalProfile): boolean {
  return publicSellerRegistryCancelled(profile) || BLOCKED.has((profile.partnerStatus ?? "").toLowerCase());
}
