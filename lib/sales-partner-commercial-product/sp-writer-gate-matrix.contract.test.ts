/**
 * V9 SP E2E gate matrix — Agent 2 documents/integrates Agent 4 + Agent 3 contracts.
 * Does not flip writers or invent duplicate Core tables.
 */
import assert from "node:assert/strict";
import { MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED } from "./commission-rules";
import { MERCHANT_SALES_LINK_WRITES_ACTIVATED } from "./merchant-sales-links";
import { PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED } from "./product-commission-register";
import { RECRUITMENT_LANDING_WRITES_ACTIVATED } from "./recruitment-landing";
import { SELLER_APPLICATION_WRITES_ACTIVATED } from "./seller-membership-list";
import { SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED } from "./product-admin";
import { MARKETING_MATERIALS_WRITES_ACTIVATED } from "@/lib/marketing-materials/constants";
import { SALES_PARTNER_BRANDING_WRITES_ACTIVATED } from "./constants";
import {
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
  SHARED_MARKETING_WRITES_ACTIVATED,
} from "@/lib/shared-marketing/channel-formats";
import { SELLER_COMM_EMAIL_TRANSPORT_ALLOWED } from "@/lib/seller-communication/shared-email-events";

/** Canonical residual YES pack for merchant Staging writers (sealed Y1–Y7). */
export const SP_STAGING_YES_PACK_V6 =
  "docs/platform/AIPIFY_AGENT_4_MERCHANT_STAGING_Y1_Y7_EXECUTION_AND_SELLER_E2E_V6_YES_PACK.text" as const;

/** V9 operational completion YES pack (Y8/Y9 SQL + remaining flags/fixtures). */
export const SP_STAGING_YES_PACK_V9 =
  "docs/platform/AIPIFY_AGENT_4_STAGING_OPERATIONAL_COMPLETION_V9_YES_PACK.text" as const;

export const SP_JOURNEY_WRITER_GATES = [
  {
    id: "SP-JOURNEY01",
    action: "recruitment dual links / publish",
    gate: "RECRUITMENT_LANDING_WRITES_ACTIVATED",
    activated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V6,
  },
  {
    id: "SP-JOURNEY02",
    action: "recruitment save / locale drafts / Kompis translate",
    gate: "RECRUITMENT_LANDING_WRITES_ACTIVATED",
    activated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V6,
  },
  {
    id: "SP-JOURNEY02b",
    action: "seller application approve",
    gate: "SELLER_APPLICATION_WRITES_ACTIVATED",
    activated: SELLER_APPLICATION_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V9,
  },
  {
    id: "SP-JOURNEY03",
    action: "commission rules save/reload",
    gate: "MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED",
    activated: MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V6,
  },
  {
    id: "SP-JOURNEY03b",
    action: "product commission register",
    gate: "PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED",
    activated: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V6,
  },
  {
    id: "SP-JOURNEY03c",
    action: "tenant product create/publish",
    gate: "SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED",
    activated: SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V6,
  },
  {
    id: "SP-JOURNEY04",
    action: "store connect / secrets / webhooks",
    gate: "Agent 4 integration YES (no live connect)",
    activated: false,
    owner: "agent_4",
    yesPack: "separate store-connect YES — not in V6 Y1–Y7",
  },
  {
    id: "SP-JOURNEY05",
    action: "sales email send",
    gate: "SELLER_COMM_EMAIL_TRANSPORT_ALLOWED",
    activated: SELLER_COMM_EMAIL_TRANSPORT_ALLOWED,
    owner: "agent_3",
    yesPack: "Agent 3 communication YES — send remains OFF",
  },
  {
    id: "SP-JOURNEY06",
    action: "messages compose/send",
    gate: "Agent 3 TCM Core + notification-plan (email fail-closed)",
    activated: false,
    owner: "agent_3",
    yesPack: "Agent 3 messaging — transport OFF; Core TCM may be applied",
  },
  {
    id: "SP-JOURNEY07a",
    action: "merchant sales links",
    gate: "MERCHANT_SALES_LINK_WRITES_ACTIVATED",
    activated: MERCHANT_SALES_LINK_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V9,
  },
  {
    id: "SP-JOURNEY07b",
    action: "materials / learning publish",
    gate: "MARKETING_MATERIALS_WRITES_ACTIVATED",
    activated: MARKETING_MATERIALS_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V9,
  },
  {
    id: "SP-JOURNEY07c",
    action: "shared marketing package writes",
    gate: "SHARED_MARKETING_WRITES_ACTIVATED",
    activated: SHARED_MARKETING_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V9,
  },
  {
    id: "SP-JOURNEY07d",
    action: "shared marketing publish + storage",
    gate: "SHARED_MARKETING_PUBLISH_ACTIVATED+STORAGE",
    activated: SHARED_MARKETING_PUBLISH_ACTIVATED || SHARED_MARKETING_STORAGE_ACTIVATED,
    owner: "agent_4",
    yesPack: SP_STAGING_YES_PACK_V9,
  },
  {
    id: "SP-JOURNEY_branding",
    action: "program branding read/write flag",
    gate: "SALES_PARTNER_BRANDING_WRITES_ACTIVATED",
    activated: SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
    owner: "agent_4",
    yesPack: "branding gate already true in APP constants — Core still required for durable save",
  },
] as const;

for (const row of SP_JOURNEY_WRITER_GATES) {
  if (row.id === "SP-JOURNEY_branding") {
    assert.equal(row.activated, true, row.id);
  } else {
    assert.equal(row.activated, false, `${row.id} must stay fail-closed until owner YES`);
  }
}

assert.equal(
  SP_JOURNEY_WRITER_GATES.filter((r) => r.activated).length,
  1,
  "only branding flag is true; journey writers remain gated",
);

console.log("sp-writer-gate-matrix: ok", SP_JOURNEY_WRITER_GATES.length, "rows");
