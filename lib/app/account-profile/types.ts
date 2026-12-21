/**
 * APP Profile / Customer relationship read model.
 * Each UI field maps to an explicit source — never invent contact or company values.
 */

export type AccountProfileFieldSource =
  | "users.full_name"
  | "auth.users.email"
  | "auth.users.phone"
  | "auth.users.updated_at"
  | "users.role"
  | "users.created_at"
  | "get_app_organization_context.workspace_name"
  | "get_app_organization_context.plan_name"
  | "get_app_organization_context.license_status"
  | "get_app_organization_context.customer_id"
  | "customers.customer_number"
  | "customers.company_name"
  | "organization_registration_profiles"
  | "payment_profiles"
  | "auth.user_metadata.avatar_url"
  | "auth.user_metadata.personal_address"
  | "growth_partner_app_profiles.phone"
  | "growth_partner_app_profiles"
  | "unavailable";

export type AccountProfileRole =
  | "owner"
  | "admin"
  | "support"
  | "staff"
  | "read_only"
  | "member";

export type AccountProfileLicense =
  | "active"
  | "paused"
  | "grace"
  | "trialing"
  | "cancelled";

export type AccountProfileField = {
  value: string | null;
  source: AccountProfileFieldSource;
  /**
   * Auth email stays locked. Personal address is editable until a confirmed
   * complete save, then locked pending controlled correction.
   */
  editable: boolean;
};

export type AccountProfileView = {
  fullName: AccountProfileField;
  email: AccountProfileField;
  phone: AccountProfileField;
  address: AccountProfileField;
  personalAddressStreet: string | null;
  personalAddressPostalCode: string | null;
  personalAddressCity: string | null;
  personalAddressCountry: string | null;
  /** Seller payout bank section on canonical profile. */
  sellerPayoutAvailable: boolean;
  sellerApplicant: boolean;
  sellerPendingReview: boolean;
  /** Customer subscription and invoice links. Hidden for seller-only accounts without a paid workspace. */
  customerBillingLinksVisible: boolean;
  companySubmittedNotVerified: boolean;
  role: AccountProfileRole | null;
  roleSource: AccountProfileFieldSource;
  avatarUrl: string | null;
  avatarSource: AccountProfileFieldSource;
  initials: string;
  /** True when any stored company registration field is present. */
  hasCompanyDetails: boolean;
  /** Failed Core company read — show unavailable, not empty invent. */
  companyReadUnavailable: boolean;
  companyName: AccountProfileField;
  companyOrganizationNumber: AccountProfileField;
  companyWebsite: AccountProfileField;
  companyWebsiteHref: string | null;
  companyPhone: AccountProfileField;
  companyAddress: AccountProfileField;
  /** Missing or placeholder postal/city after cleanup — complete via change request. */
  companyAddressIncomplete: boolean;
  companyInvoiceAddress: AccountProfileField;
  relationship: {
    workspaceName: AccountProfileField;
    planName: AccountProfileField;
    license: AccountProfileLicense | null;
    licenseSource: AccountProfileFieldSource;
    customerReference: AccountProfileField;
    /** Raw UUID references stay off the page. */
    referenceHidden: boolean;
    /** Official AIP-###### number for this organization only. */
    officialCustomerNumber: AccountProfileField;
    applicationReference: AccountProfileField;
    sellerStatus: AccountProfileField;
    sellerCertification: AccountProfileField;
    recruiterName: AccountProfileField;
    registeredAt: AccountProfileField;
    updatedAt: AccountProfileField;
  };
  /** Secure APP screen lock is not active without owner-approved backend. */
  screenLock: {
    status: "not_activated";
  };
  links: {
    subscription: string;
    invoices: string;
    security: string;
    privacy: string;
    license: string;
    notifications: string;
    companySettings: string | null;
  };
};

export type AccountProfileDataMappingRow = {
  uiField: string;
  source: AccountProfileFieldSource;
  editable: boolean;
};

/** Tenant-scoped company registration snapshot for APP profile. */
export type AccountCompanyProfileRead = {
  readState: "ready" | "unavailable";
  legalName: string | null;
  organizationNumber: string | null;
  website: string | null;
  phone: string | null;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  invoiceStreet: string | null;
  invoicePostalCode: string | null;
  invoiceCity: string | null;
  invoiceCountry: string | null;
  invoiceSameAsCompany: boolean;
};
