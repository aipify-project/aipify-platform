/**
 * Merchant display name from authorized tenant sources only.
 * Never substitutes Aipify / Sales Partner / platform identity.
 */

export function resolveAuthorizedMerchantDisplayName(input: {
  brandingName?: string | null;
  workspaceName?: string | null;
  licensedTo?: string | null;
}): string | null {
  const candidates = [input.brandingName, input.workspaceName, input.licensedTo];
  for (const value of candidates) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed) return trimmed;
  }
  return null;
}
