/**
 * Public seller registration — never surface raw Postgres / PostgREST diagnostics
 * to applicants. Map known safe business codes; everything else → generic.
 */

const SAFE_BUSINESS_CODES = new Set([
  "csp_seller_exists",
  "seller_application_already_exists",
  "existing_account_application_conflict",
  "existing_customer_company_required",
  "Authentication required",
  "full_name is required",
  "company_name is required",
  "country is required",
  "address is required",
  "phone_number is required",
  "email is required",
  "registered_business_confirmed is required",
  "certification_understood is required",
  "info_accurate_confirmed is required",
  "terms_accepted is required",
  "email must match authenticated account",
]);

const TECHNICAL_RE =
  /operator does not exist|Postgres|PostgREST|PGRST|SQLSTATE|42883|23505|syntax error|permission denied for|relation .* does not exist|function .* does not exist|column .* does not exist|duplicate key value|unique constraint|customers_email_lower_uidx|violates unique/i;

const SAFE_CODE_MESSAGES: Record<string, string> = {
  seller_application_already_exists:
    "An application for this account already exists. Sign in to continue in the seller panel.",
  existing_account_application_conflict:
    "This account is already registered. Sign in with your existing account to continue as a seller.",
  existing_customer_company_required:
    "Your account could not be linked automatically. Please contact support.",
  csp_seller_exists: "csp_seller_exists",
};

export function sanitizePublicSellerSignupError(
  raw: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message = typeof raw === "string" ? raw.trim() : "";
  if (!message) return fallback;
  if (TECHNICAL_RE.test(message)) return fallback;
  if (SAFE_CODE_MESSAGES[message]) return SAFE_CODE_MESSAGES[message];
  if (SAFE_BUSINESS_CODES.has(message)) return message;
  // Keep short, non-technical validation messages from Core when clearly human-readable.
  if (message.length <= 120 && !/[;{}<>]|::/.test(message) && !/\bselect\b|\binsert\b/i.test(message)) {
    return message;
  }
  return fallback;
}
