import type { GpSellerEmailKind } from "./confirmation-email";

export function publicSellerDecisionEmailKind(
  status: string | null | undefined,
  previousStatus?: string | null,
): GpSellerEmailKind | null {
  const value = (status ?? "").trim().toLowerCase();
  const previous = (previousStatus ?? "").trim().toLowerCase();
  if (value === "approved" && previous === "suspended") return "application_reactivated";
  if (value === "approved") return "application_approved";
  if (value === "rejected") return "application_rejected";
  if (value === "needs_information") return "needs_information";
  if (value === "suspended") return "application_suspended";
  return null;
}
