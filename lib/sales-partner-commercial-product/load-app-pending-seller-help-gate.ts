import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerAwaitingProgramDecision } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/** APP help stays open for pending applicants; operational seller CTAs stay closed. */
export async function loadAppPendingSellerHelpLocked(): Promise<boolean> {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) return false;
  const profileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
  if (!profileRead.ok || !profileRead.profile) return false;
  return publicSellerAwaitingProgramDecision({
    partnerStatus: profileRead.profile.partnerStatus,
    organizationId: profileRead.profile.organizationId,
    customerStatus: profileRead.profile.customerStatus,
    customerMarkedRemoved: profileRead.profile.customerMarkedRemoved,
  });
}
