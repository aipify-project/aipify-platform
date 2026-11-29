"use client";

export { passwordsConfirmReady } from "@/lib/auth/password-confirm";

export function PasswordMatchHint({
  password,
  confirmPassword,
  matchLabel,
  mismatchLabel,
}: {
  password: string;
  confirmPassword: string;
  matchLabel: string;
  mismatchLabel: string;
}) {
  if (!confirmPassword) return null;
  const match = password.length > 0 && password === confirmPassword;
  return (
    <p
      className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
        match ? "text-emerald-700" : "text-rose-700"
      }`}
      role="status"
      aria-live="polite"
      data-password-match={match ? "true" : "false"}
    >
      <span aria-hidden="true">{match ? "✓" : "✕"}</span>
      {match ? matchLabel : mismatchLabel}
    </p>
  );
}
