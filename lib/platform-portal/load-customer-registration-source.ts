import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseDocumentedRegistrationSource,
  unavailableRegistrationSource,
  type CustomerRegistrationSource,
} from "./registration-source";

export async function loadCustomerRegistrationSource(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerRegistrationSource> {
  const { data, error } = await admin
    .from("organization_registration_profiles")
    .select("workspace_metadata")
    .eq("customer_id", customerId)
    .maybeSingle();

  if (error) return unavailableRegistrationSource();
  if (!data) return { readState: "ready", sourceKey: null };
  return parseDocumentedRegistrationSource(data.workspace_metadata);
}
