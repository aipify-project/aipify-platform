import { fetchPublicSellerApplicationDetail } from "@/lib/platform/public-seller-application-detail";
import { derivedPublicSellerApplicationRef } from "@/lib/platform/public-seller-application-review";
import {
  deliverGpSellerConfirmationEmail,
  type GpSellerEmailKind,
} from "./confirmation-email";
import { publicSellerDecisionEmailKind } from "./decision-email-kind";

export { publicSellerDecisionEmailKind };

export async function deliverPublicSellerDecisionEmail(input: {
  profileId: string;
  status: string;
  previousStatus?: string | null;
  unchanged: boolean;
  idempotencyKey?: string | null;
}): Promise<{
  attempted: boolean;
  outcome: string;
  kind: GpSellerEmailKind | null;
}> {
  const kind = publicSellerDecisionEmailKind(input.status, input.previousStatus);
  if (!kind || input.unchanged) {
    return { attempted: false, outcome: input.unchanged ? "unchanged" : "no_mail_for_status", kind };
  }

  const detail = await fetchPublicSellerApplicationDetail(input.profileId);
  if (detail.kind !== "found" || !detail.detail.email) {
    return { attempted: false, outcome: "no_email", kind };
  }

  const receipt = await deliverGpSellerConfirmationEmail({
    kind,
    to: detail.detail.email,
    locale: detail.detail.preferredLocale ?? "en",
    vars: {
      name: detail.detail.fullName,
      recruitingCompany: "Aipify Group AS",
      applicationReference: derivedPublicSellerApplicationRef(detail.detail.profileId),
      status:
        kind === "application_approved" || kind === "application_reactivated"
          ? "approved"
          : kind === "application_rejected"
            ? "rejected"
            : "pending",
    },
    idempotencyKey: `gp-decision-${input.profileId}-${kind}-${input.idempotencyKey || detail.detail.lastDecisionAt || "once"}`,
  });

  return { attempted: true, outcome: receipt.outcome, kind };
}
