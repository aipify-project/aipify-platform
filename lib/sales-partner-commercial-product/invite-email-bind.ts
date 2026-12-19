/**
 * Seller invitation accept must bind to the confirmed invitee email.
 * Never treat an unverified or mismatched session as membership proof.
 */

export function normalizeInviteEmail(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

export function sessionEmailIsConfirmed(input: {
  email?: string | null;
  emailConfirmedAt?: string | null;
}): boolean {
  return Boolean(normalizeInviteEmail(input.email) && String(input.emailConfirmedAt ?? "").trim());
}

export function inviteeEmailMatchesSession(input: {
  inviteeEmail?: string | null;
  sessionEmail?: string | null;
  emailConfirmedAt?: string | null;
}): boolean {
  if (!sessionEmailIsConfirmed({ email: input.sessionEmail, emailConfirmedAt: input.emailConfirmedAt })) {
    return false;
  }
  const invitee = normalizeInviteEmail(input.inviteeEmail);
  const session = normalizeInviteEmail(input.sessionEmail);
  return Boolean(invitee && session && invitee === session);
}
