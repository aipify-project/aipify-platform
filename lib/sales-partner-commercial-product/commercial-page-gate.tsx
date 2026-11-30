import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { CommercialPageContext } from "./load-commercial-page";
import type { SalesPartnerCommercialLabels } from "./labels";

export function CommercialEntitlementNotice(props: {
  mode: Extract<
    CommercialPageContext,
    { mode: "temporarily_unavailable" | "activation_pending" }
  >["mode"];
  labels: SalesPartnerCommercialLabels;
}) {
  const title =
    props.mode === "temporarily_unavailable"
      ? props.labels.entitlementTemporarilyUnavailableTitle
      : props.labels.entitlementActivationPendingTitle;
  const body =
    props.mode === "temporarily_unavailable"
      ? props.labels.entitlementTemporarilyUnavailableBody
      : props.labels.entitlementActivationPendingBody;
  return (
    <div className={`${AppLayoutClasses.card} max-w-xl space-y-2`}>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
    </div>
  );
}
