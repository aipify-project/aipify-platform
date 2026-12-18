/**
 * SERVER-ONLY: verified company issuer identity from authorized Core organization.
 * Never invents organization numbers, never falls back to Aipify Group AS.
 */
import "server-only";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuthorizedCompanyIssuerIdentity = {
  organizationId: string;
  legalName: string;
  organizationNumber: string | null;
  country: string | null;
  logoUrl: string | null;
  complete: boolean;
};

function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function firstNonEmpty(...values: unknown[]): string | null {
  for (const value of values) {
    const trimmed = trimOrNull(value);
    if (trimmed) return trimmed;
  }
  return null;
}

/**
 * Resolve legal name, organization number, country and branding for one Core organization.
 * Missing org number or country stays null — callers fail closed for certificates.
 */
export async function resolveAuthorizedCompanyIssuerIdentity(
  organizationId: string,
): Promise<AuthorizedCompanyIssuerIdentity | null> {
  const orgId = organizationId.trim();
  if (!UUID_RE.test(orgId)) return null;

  try {
    const admin = createServiceRoleClient();

    const { data: org } = await admin
      .from("organizations")
      .select("id, name, branding_logo_url")
      .eq("id", orgId)
      .maybeSingle();

    const { data: customerById } = await admin
      .from("customers")
      .select("id, company_id, company_name, organization_number, country")
      .eq("id", orgId)
      .maybeSingle();

    const { data: customerByCompany } = customerById
      ? { data: null }
      : await admin
          .from("customers")
          .select("id, company_id, company_name, organization_number, country")
          .eq("company_id", orgId)
          .limit(1)
          .maybeSingle();

    const customer = customerById ?? customerByCompany;

    const { data: registration } = await admin
      .from("organization_registration_profiles")
      .select(
        "company_name, organization_number, organization_country, owner_country, logo_url",
      )
      .or(`organization_id.eq.${orgId},customer_id.eq.${orgId}`)
      .limit(1)
      .maybeSingle();

    const { data: branding } = await admin
      .from("sales_partner_program_branding")
      .select("company_name, logo_path")
      .eq("owner_organization_id", orgId)
      .limit(1)
      .maybeSingle();

    const legalName = firstNonEmpty(
      branding?.company_name,
      customer?.company_name,
      registration?.company_name,
      org?.name,
    );
    if (!legalName || legalName === COMPANY_CONFIG.legalCompanyName) {
      return null;
    }

    const organizationNumber = firstNonEmpty(
      customer?.organization_number,
      registration?.organization_number,
    );
    const country = firstNonEmpty(
      customer?.country,
      registration?.organization_country,
      registration?.owner_country,
    );
    const logoUrl = firstNonEmpty(
      branding?.logo_path,
      registration?.logo_url,
      org?.branding_logo_url,
    );

    return {
      organizationId: orgId,
      legalName,
      organizationNumber,
      country,
      logoUrl,
      complete: Boolean(organizationNumber && country),
    };
  } catch {
    return null;
  }
}

export async function resolveCourseIssuerOrganizationId(
  courseKey: string,
): Promise<string | null> {
  const key = courseKey.trim();
  if (!key) return null;
  try {
    const admin = createServiceRoleClient();
    const { data } = await admin
      .from("csp_academy_courses")
      .select("issuer_kind, issuer_organization_id")
      .eq("course_key", key)
      .maybeSingle();
    if (!data || data.issuer_kind !== "company") return null;
    return typeof data.issuer_organization_id === "string" ? data.issuer_organization_id : null;
  } catch {
    return null;
  }
}
