import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  EMPTY_DIRECT_FREE_CUSTOMER,
  parseDirectFreeCustomerResult,
  type DirectFreeCustomerEnsureResult,
} from "@/lib/registration/direct-free-customer";
import { preserveDirectFreeSignupProfile } from "@/lib/registration/preserve-direct-free-profile";

export type { DirectFreeCustomerEnsureResult };

/**
 * Resume a verified direct free customer onto the canonical customer + Kompis Web Free license.
 * Missing Core writer is fail-closed: no fake license and no thrown login break.
 */
export async function ensureDirectFreeAipifyCustomer(
  supabase: SupabaseClient,
): Promise<DirectFreeCustomerEnsureResult> {
  const { data, error } = await supabase.rpc("ensure_direct_free_aipify_customer");
  if (error) {
    return { ...EMPTY_DIRECT_FREE_CUSTOMER, reason: "writer_unavailable" };
  }
  const result = parseDirectFreeCustomerResult(data);
  if (result.ok && !result.skipped) {
    const user = await getAuthenticatedUserFromSession(supabase);
    if (user) {
      await preserveDirectFreeSignupProfile({
        user,
        organizationId: result.organizationId,
      });
    }
  }
  return result;
}

export async function readDirectFreeKompisWebStatus(
  supabase: SupabaseClient,
): Promise<DirectFreeCustomerEnsureResult> {
  const { data, error } = await supabase.rpc("get_direct_free_kompis_web_status");
  if (error) {
    return { ...EMPTY_DIRECT_FREE_CUSTOMER, reason: "status_unavailable" };
  }
  return parseDirectFreeCustomerResult(data);
}
