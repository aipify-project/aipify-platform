/**
 * V5 consolidated commercial activation stages — conditional owner YES order.
 * Does not re-request LIVE 51 Stripe bind or Finance RLS P0.
 * Booking/Rental purchase stays closed until Agent 5 readiness + separate YES.
 */

import {
  A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED,
  buildAgent1PurchaseMenuActivationContract,
} from "@/lib/aipify-booking-rental/v6/a1-purchase-menu-activation";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "@/lib/aipify-booking-rental/v5/commercial-activation";
import { reportSpacePackGapVsSealed51 } from "./space-pack-manifest-gap-v4";
import { getCommercialJourneyReadinessV2 } from "./commercial-journey-readiness-v2";

export const COMMERCIAL_ACTIVATION_STAGES_CONTRACT_ID =
  "aipify.commerce.activation_stages.v5" as const;

export type CommercialActivationStageStatus =
  | "done"
  | "ready_awaiting_yes"
  | "blocked_dependency"
  | "blocked_peer"
  | "not_applicable_repeat";

export type CommercialActivationStage = {
  id: string;
  token: string | null;
  status: CommercialActivationStageStatus;
  note: string;
};

export type CommercialActivationStagesV5 = {
  contractId: typeof COMMERCIAL_ACTIVATION_STAGES_CONTRACT_ID;
  stripeLive51: "done_do_not_repeat";
  financeRlsP0: "done_do_not_repeat";
  bookingRentalOverlapSqlProduction: "done_per_agent5_apply_result";
  bookingRentalCheckoutOpen: false;
  spacePackGapMissingVariants: number;
  stages: CommercialActivationStage[];
  copyReadyOwnerSequence: string[];
};

export function buildCommercialActivationStagesV5(
  env: NodeJS.ProcessEnv = process.env,
): CommercialActivationStagesV5 {
  const journey = getCommercialJourneyReadinessV2(env);
  const spacePack = reportSpacePackGapVsSealed51();
  const bookingMenu = buildAgent1PurchaseMenuActivationContract();

  const stages: CommercialActivationStage[] = [
    {
      id: "demo_ordinary_org",
      token: "YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1",
      status: "ready_awaiting_yes",
      note: "P1 ordinary APP registration · demo@aipify.ai · owner-supplied verified orgnr · Agent 2 passwordless ready. Pack: AIPIFY_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_YES_PACK_V1.text",
    },
    {
      id: "authorized_customer_org",
      token: "YES_AUTHORIZED_CUSTOMER_ORG",
      status: "blocked_dependency",
      note: "Requires Demo organization_id after create. Set AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID on both Production projects before checkout flags.",
    },
    {
      id: "checkout_flags",
      token: "YES_PRODUCTION_CHECKOUT_FLAGS",
      status: "blocked_dependency",
      note: "AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1 on both Production aliases; TEST flag unset. After authorized org env live.",
    },
    {
      id: "first_ordinary_purchase",
      token: "YES_FIRST_ORDINARY_APP_PURCHASE",
      status: "blocked_dependency",
      note: "Owner completes hosted payment for named product/tenant/amount. Agent records redacted entitlement+menu proof only.",
    },
    {
      id: "design_pack_live",
      token: "YES_DESIGN_PACK_CHECKOUT_LIVE",
      status: "blocked_peer",
      note: "Separate one-time Design Pack after Agent 4 preconditions. Not implied by ordinary checkout YES.",
    },
    {
      id: "booking_rental_purchase",
      token: A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED,
      status: CHECKOUT_OPEN_FOR_BOOKING_RENTAL ? "ready_awaiting_yes" : "blocked_peer",
      note: `Overlap SQL Production applied (Agent 5). purchasable/CHECKOUT_OPEN=${String(CHECKOUT_OPEN_FOR_BOOKING_RENTAL)}. Keep 24 LIVE Booking/Rental price IDs. Menu surfaces: ${bookingMenu.menuSurfaces.map((s) => s.href).join(", ")}.`,
    },
    {
      id: "space_pack_bind",
      token: "YES_PRODUCTION_SPACE_PACK_LIVE_BIND",
      status: spacePack.missingProposalKeys.length > 0 ? "ready_awaiting_yes" : "done",
      note: `Space Packs absent from sealed 51. LIVE IDs located (${spacePack.locatedLivePriceIds.length}/4) via Stripe RO — Core/checkout bind still requires YES_PRODUCTION_SPACE_PACK_LIVE_BIND. Do not recreate Stripe prices. Do not re-bind 51.`,
    },
    {
      id: "partners_retirement",
      token: "YES_RETIRE_AUTHENTICATED_PARTNERS_SHELL",
      status: "blocked_dependency",
      note: "Only after owner visual QA of native Selgerpanel + soft-redirect proof. Public verify /s/{slug} stay.",
    },
  ];

  const copyReadyOwnerSequence = [
    "1) Agent 2 confirms passwordless for demo@aipify.ai",
    "2) YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1 + organization_number=<verified>",
    "3) RO verify ordinary org UUID · then YES_AUTHORIZED_CUSTOMER_ORG organization_id=<uuid> on both Production projects",
    "4) YES_PRODUCTION_CHECKOUT_FLAGS (both aliases; never TEST)",
    "5) YES_FIRST_ORDINARY_APP_PURCHASE for named product (default Sales Partner Starter month unless owner names another)",
    "6) Optional separate: YES_DESIGN_PACK_CHECKOUT_LIVE · YES_BOOKING_RENTAL_PURCHASE_CHECKOUT_OPEN_AIPIFY_GROUP_AS · YES_PRODUCTION_SPACE_PACK_LIVE_BIND · YES_RETIRE_AUTHENTICATED_PARTNERS_SHELL",
  ];

  void journey.overallComplete;

  return {
    contractId: COMMERCIAL_ACTIVATION_STAGES_CONTRACT_ID,
    stripeLive51: "done_do_not_repeat",
    financeRlsP0: "done_do_not_repeat",
    bookingRentalOverlapSqlProduction: "done_per_agent5_apply_result",
    bookingRentalCheckoutOpen: false,
    spacePackGapMissingVariants: spacePack.missingProposalKeys.length,
    stages,
    copyReadyOwnerSequence,
  };
}
