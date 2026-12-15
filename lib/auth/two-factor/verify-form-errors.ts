/** Stable MFA verify/challenge client error codes → label keys. */

export type TwoFactorVerifyErrorKey =
  | "codeRequired"
  | "invalidCode"
  | "challengeLocked"
  | "unauthorized"
  | "configError"
  | "notEnabled"
  | "challengeCreateFailed"
  | "challengeNotFound"
  | "generic";

export function mapTwoFactorVerifyClientError(
  code: string | null | undefined,
): TwoFactorVerifyErrorKey {
  switch ((code ?? "").trim()) {
    case "codeRequired":
      return "codeRequired";
    case "invalidCode":
      return "invalidCode";
    case "challengeLocked":
    case "challenge_locked_or_expired":
      return "challengeLocked";
    case "unauthorized":
    case "Unauthorized":
      return "unauthorized";
    case "configError":
      return "configError";
    case "notEnabled":
    case "not_enabled":
      return "notEnabled";
    case "challengeCreateFailed":
      return "challengeCreateFailed";
    case "challengeNotFound":
    case "challenge_not_found":
      return "challengeNotFound";
    default:
      return "generic";
  }
}
