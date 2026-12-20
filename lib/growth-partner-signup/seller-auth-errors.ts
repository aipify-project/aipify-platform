/**
 * Public seller application — classify Auth failures without treating
 * transport, restart, or unknown errors as a proven existing account.
 */

export type SellerAuthErrorLike = {
  message?: string | null;
  status?: number | null;
  code?: string | null;
  name?: string | null;
};

export type SellerSignInDecision =
  | { action: "continue" }
  | { action: "signup" }
  | { action: "confirm_email" }
  | { action: "retryable_failure" };

export type SellerSignUpDecision =
  | { action: "continue" }
  | { action: "confirm_email" }
  | { action: "existing_account" }
  | { action: "retryable_failure" };

function normalizedMessage(error: SellerAuthErrorLike | null | undefined): string {
  return (error?.message ?? "").trim().toLowerCase();
}

function normalizedCode(error: SellerAuthErrorLike | null | undefined): string {
  return (error?.code ?? "").trim().toLowerCase();
}

function statusOf(error: SellerAuthErrorLike | null | undefined): number {
  return typeof error?.status === "number" ? error.status : 0;
}

export function isSellerEmailUnconfirmedError(
  error: SellerAuthErrorLike | null | undefined,
): boolean {
  const msg = normalizedMessage(error);
  const code = normalizedCode(error);
  return msg.includes("email not confirmed") || code === "email_not_confirmed";
}

export function isSellerMissingAccountSignInError(
  error: SellerAuthErrorLike | null | undefined,
): boolean {
  if (!error || isSellerEmailUnconfirmedError(error)) return false;
  const msg = normalizedMessage(error);
  const code = normalizedCode(error);
  return (
    msg.includes("invalid login") ||
    msg.includes("invalid credentials") ||
    code === "invalid_credentials" ||
    code === "invalid_grant"
  );
}

export function isSellerExistingAccountSignUpError(
  error: SellerAuthErrorLike | null | undefined,
): boolean {
  if (!error) return false;
  const msg = normalizedMessage(error);
  const code = normalizedCode(error);
  return (
    code === "user_already_exists" ||
    code === "email_exists" ||
    msg.includes("already registered") ||
    msg.includes("user already exists") ||
    msg.includes("email address already") ||
    (msg.includes("already") && (msg.includes("registered") || msg.includes("exists")))
  );
}

export function isSellerAuthTransportFailure(
  error: SellerAuthErrorLike | null | undefined,
): boolean {
  if (!error) return false;
  const status = statusOf(error);
  const msg = normalizedMessage(error);
  const name = (error.name ?? "").trim().toLowerCase();
  return (
    status === 0 ||
    status === 408 ||
    status === 429 ||
    status >= 500 ||
    name === "aborterror" ||
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("authretryablefetcherror") ||
    msg.endsWith("_timeout")
  );
}

export function shouldRetrySellerAuthFailure(
  error: SellerAuthErrorLike | null | undefined,
): boolean {
  if (!error || isSellerMissingAccountSignInError(error) || isSellerEmailUnconfirmedError(error)) {
    return false;
  }
  if (isSellerExistingAccountSignUpError(error)) return false;
  return isSellerAuthTransportFailure(error);
}

export function decideSellerSignIn(
  error: SellerAuthErrorLike | null | undefined,
): SellerSignInDecision {
  if (!error) return { action: "continue" };
  if (isSellerEmailUnconfirmedError(error)) return { action: "confirm_email" };
  if (isSellerMissingAccountSignInError(error)) return { action: "signup" };
  return { action: "retryable_failure" };
}

export function decideSellerSignUp(input: {
  error?: SellerAuthErrorLike | null;
  hasSession: boolean;
}): SellerSignUpDecision {
  if (input.error) {
    if (isSellerExistingAccountSignUpError(input.error)) return { action: "existing_account" };
    return { action: "retryable_failure" };
  }
  if (!input.hasSession) return { action: "confirm_email" };
  return { action: "continue" };
}
