import { Suspense } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  SalesPartnerInviteAcceptPanel,
  type InviteAcceptLabels,
} from "@/components/app/sales-partner-commercial/SalesPartnerInviteAcceptPanel";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";

function readInviteAcceptLabels(dict: Record<string, unknown>): InviteAcceptLabels {
  const customerApp = (dict.customerApp ?? {}) as Record<string, unknown>;
  const root = (customerApp.salesPartnerCommercial ?? {}) as Record<string, unknown>;
  const invite = (root.inviteAccept ?? {}) as Record<string, unknown>;
  const str = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);
  return {
    title: str(invite.title, "Seller invitation"),
    successBody: str(
      invite.successBody,
      "Your seller membership is active for this company. You can open products and sales tools for programmes you are authorised to sell.",
    ),
    waitlistBody: str(
      invite.waitlistBody,
      "Your registration is saved. You are on the waitlist until a seller place is available. Sales tools stay closed while you wait.",
    ),
    duplicateBody: str(
      invite.duplicateBody,
      "This invitation was already accepted. Your seller access remains available.",
    ),
    continueCta: str(invite.continueCta, "Continue"),
    blockedBody: str(
      invite.blockedBody,
      "Invitation acceptance opens when seller invitations are activated for this organisation.",
    ),
    errorExpired: str(
      invite.errorExpired,
      "This invitation has expired. Ask the company admin to send a new one.",
    ),
    errorRevoked: str(
      invite.errorRevoked,
      "This invitation was revoked. Ask the company admin for a new invitation.",
    ),
    errorCapacity: str(
      invite.errorCapacity,
      "This company has no available seller places right now.",
    ),
    errorInvalid: str(invite.errorInvalid, "This invitation link is not valid."),
    errorEmailMismatch: str(
      invite.errorEmailMismatch,
      "This invitation belongs to a different email address. Sign in with the invited account.",
    ),
    errorGeneric: str(
      invite.errorGeneric,
      "Something unexpected happened. Please try again or contact the company admin.",
    ),
  };
}

export default async function SalesPartnerInviteAcceptPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const labels = readInviteAcceptLabels(dict as Record<string, unknown>);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerInviteAcceptPanel labels={labels} />
    </Suspense>
  );
}
