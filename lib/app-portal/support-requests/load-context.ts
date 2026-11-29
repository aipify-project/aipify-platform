import "server-only";

import { loadAccountProfileView } from "@/lib/app/account-profile/load";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { createClient } from "@/lib/supabase/server";
import {
  buildSupportProductOptionsFromAccess,
  buildSupportSenderDto,
  type SupportProductLabelMap,
  type SupportRequestContextDto,
  type SupportRequestContextErrorDto,
} from "./context-dto";

/**
 * Authoritative support create-form context for the signed-in APP user.
 * Identity from account profile; products from the same entitlement reads as Mine produkter.
 */
export async function loadSupportRequestContext(
  productLabels: SupportProductLabelMap
): Promise<SupportRequestContextDto | SupportRequestContextErrorDto> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "unauthorized" };

    const [profile, reads] = await Promise.all([
      loadAccountProfileView(),
      loadSubscriptionProductReads(),
    ]);

    const sender = buildSupportSenderDto({
      fullName: profile?.fullName.value ?? null,
      initials: profile?.initials ?? null,
      workspaceName: profile?.relationship.workspaceName.value ?? null,
      companyName:
        profile?.companyName.value ??
        profile?.relationship.workspaceName.value ??
        null,
      customerNumber: profile?.relationship.officialCustomerNumber.value ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
    });

    const products = buildSupportProductOptionsFromAccess(reads.access, productLabels);

    return { ok: true, sender, products };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
