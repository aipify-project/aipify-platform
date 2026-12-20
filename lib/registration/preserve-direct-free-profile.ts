import "server-only";

import type { User } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

function asMetaString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function readDirectFreeSignupProfile(user: User | null | undefined): {
  fullName: string | null;
  companyName: string | null;
  website: string | null;
} {
  const meta = user?.user_metadata ?? {};
  return {
    fullName: asMetaString(meta.full_name, 120),
    companyName: asMetaString(meta.company_name, 200),
    website: asMetaString(meta.website, 300),
  };
}

/**
 * Fill empty profile/company fields from signup metadata.
 * Never invents a company, website, or customer number.
 */
export async function preserveDirectFreeSignupProfile(input: {
  user: User;
  organizationId: string | null;
}): Promise<void> {
  const submitted = readDirectFreeSignupProfile(input.user);
  if (!submitted.fullName && !submitted.companyName) return;

  try {
    const admin = createServiceRoleClient();
    const { data: userRow } = await admin
      .from("users")
      .select("id, full_name, company_id")
      .eq("auth_user_id", input.user.id)
      .maybeSingle();

    if (userRow && submitted.fullName) {
      const current = typeof userRow.full_name === "string" ? userRow.full_name.trim() : "";
      if (!current) {
        await admin.from("users").update({ full_name: submitted.fullName }).eq("id", userRow.id);
      }
    }

    const organizationId = input.organizationId?.trim() || null;
    if (!organizationId) return;

    const { data: customer } = await admin
      .from("customers")
      .select("id, full_name, company_name, company_id")
      .eq("id", organizationId)
      .maybeSingle();
    if (!customer) return;

    const customerPatch: Record<string, string> = {};
    const currentFullName = typeof customer.full_name === "string" ? customer.full_name.trim() : "";
    const currentCompany = typeof customer.company_name === "string" ? customer.company_name.trim() : "";
    if (submitted.fullName && !currentFullName) customerPatch.full_name = submitted.fullName;
    if (submitted.companyName && !currentCompany) customerPatch.company_name = submitted.companyName;
    if (Object.keys(customerPatch).length > 0) {
      await admin.from("customers").update(customerPatch).eq("id", customer.id);
    }

    const companyId = typeof customer.company_id === "string" ? customer.company_id : "";
    if (submitted.companyName && companyId) {
      const { data: company } = await admin
        .from("companies")
        .select("id, name")
        .eq("id", companyId)
        .maybeSingle();
      const currentName = typeof company?.name === "string" ? company.name.trim() : "";
      if (company?.id && !currentName) {
        await admin.from("companies").update({ name: submitted.companyName }).eq("id", company.id);
      }
    }
  } catch {
    // Profile preservation must never break login or Free license ensure.
  }
}
