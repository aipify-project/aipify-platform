/**
 * Authoritative Core customer / company identity source map.
 * Reuse these contracts across Platform, APP, Finance, and billing readers.
 * Do not create a parallel customer registry.
 *
 * Personal identity and company identity stay logically separate.
 */

export const CUSTOMER_IDENTITY_PROFILE_CONTRACT = "customer_identity_profile_v1_20261205" as const;

/** Personal (user) identity — never mixed into company registration writes. */
export const PERSONAL_IDENTITY_SOURCES = {
  fullName: "users.full_name",
  loginEmail: "auth.users.email",
  phone: "auth.users.phone",
  avatarUrl: "auth.user_metadata.avatar_url",
  role: "users.role",
} as const;

/** Organization / company legal + display identity. */
export const ORGANIZATION_IDENTITY_SOURCES = {
  displayName: "companies.name",
  legalName: "customers.company_name",
  registrationLegalName: "organization_registration_profiles.company_name",
  organizationNumber: "organization_registration_profiles.organization_number",
  workspaceName: "get_app_organization_context.workspace_name",
  customerId: "customers.id",
  officialCustomerNumber: "customers.customer_number",
} as const;

/** Ordinary company profile (editable via Platform company-address RPC when gated). */
export const COMPANY_PROFILE_SOURCES = {
  street: "organization_registration_profiles.business_address",
  postalCode: "organization_registration_profiles.postal_code",
  city: "organization_registration_profiles.city",
  country: "organization_registration_profiles.organization_country",
  website: "organization_registration_profiles.website",
  phone: "organization_registration_profiles.owner_phone",
} as const;

/** Billing / invoice receiver address — separate from company; may equal company. */
export const BILLING_PROFILE_SOURCES = {
  street: "payment_profiles.billing_address",
  postalCode: "payment_profiles.postal_code",
  city: "payment_profiles.city",
  country: "payment_profiles.country",
  billingEmail: "payment_profiles.billing_email",
} as const;

/** Authorized contact (Platform primary contact) — person, not company. */
export const AUTHORIZED_CONTACT_SOURCES = {
  name: "customers.full_name",
  phone: "customers.phone",
  email: "customers.email",
} as const;

/**
 * Core columns that do not exist today — never invent values or show as
 * "not registered" placeholders that imply missing customer data.
 */
export const COMPANY_PROFILE_UNSUPPORTED_PRESENTATION_FIELDS = [
  "line2",
  "region",
] as const;

export const CUSTOMER_IDENTITY_DOWNSTREAM_CONSUMERS = [
  "app_profile_company_tab",
  "app_settings_company_profile",
  "platform_customer_center_company_tab",
  "platform_customer_agreements",
  "platform_finance_center",
  "platform_billing_invoices",
  "sales_partner_onboarding_company_profile",
  "email_studio_sender_context",
  "page_studio_branding_context",
  "support_customer_context",
] as const;

export type CustomerIdentityDownstreamConsumer =
  (typeof CUSTOMER_IDENTITY_DOWNSTREAM_CONSUMERS)[number];
