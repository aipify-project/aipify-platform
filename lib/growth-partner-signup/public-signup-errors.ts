/**
 * Public seller registration — never surface raw Postgres / PostgREST diagnostics
 * to applicants. Map known safe business codes; everything else → generic.
 */

const SAFE_BUSINESS_CODES = new Set([
  "csp_seller_exists",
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
  /operator does not exist|Postgres|PostgREST|PGRST|SQLSTATE|42883|syntax error|permission denied for|relation .* does not exist|function .* does not exist|column .* does not exist/i;

export function sanitizePublicSellerSignupError(
  raw: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message = typeof raw === "string" ? raw.trim() : "";
  if (!message) return fallback;
  if (SAFE_BUSINESS_CODES.has(message)) return message;
  if (TECHNICAL_RE.test(message)) return fallback;
  // Keep short, non-technical validation messages from Core when clearly human-readable.
  if (message.length <= 120 && !/[;{}<>]|::/.test(message) && !/\bselect\b|\binsert\b/i.test(message)) {
    return message;
  }
  return fallback;
}
