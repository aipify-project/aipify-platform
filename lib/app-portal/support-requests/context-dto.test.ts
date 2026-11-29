import assert from "node:assert/strict";
import {
  buildSupportProductOptionsFromAccess,
  buildSupportSenderDto,
  initialsFromDisplayName,
} from "./context-dto";
import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";

const LABELS = {
  kompis_web: "Buddy Web",
  kompis_bedrift: "Buddy Business",
  sales_partner: "Aipify Sales Partner",
} as const;

function access(partial: Partial<KompisProductAccessRead>): KompisProductAccessRead {
  return {
    webKind: "unavailable",
    webPlan: null,
    bedrift: "unknown",
    salesPartnerCommercial: "unknown",
    ...partial,
  };
}

assert.equal(initialsFromDisplayName(null), null);
assert.equal(initialsFromDisplayName("  "), null);
assert.equal(initialsFromDisplayName("Ada Lovelace"), "AL");
assert.equal(initialsFromDisplayName("Ada"), "AD");

{
  const sender = buildSupportSenderDto({
    fullName: null,
    workspaceName: "Workspace",
    companyName: "Company AS",
    customerNumber: "AIP-000001",
    avatarUrl: "/api/app/account-profile/avatar?v=1",
  });
  assert.equal(sender.fullName, null);
  assert.equal(sender.initials, null);
  assert.equal(sender.customerNumber, "AIP-000001");
  assert.equal(sender.avatarUrl, "/api/app/account-profile/avatar?v=1");
}

{
  const result = buildSupportProductOptionsFromAccess(
    access({
      webKind: "known_plan",
      webPlan: "standard",
      bedrift: "not_licensed",
      salesPartnerCommercial: "licensed",
    }),
    LABELS
  );
  assert.equal(result.readUnavailable, false);
  assert.deepEqual(
    result.items.map((i) => i.id),
    ["kompis_web", "sales_partner"]
  );
  assert.match(result.items[0]!.label, /Buddy Web/);
  assert.match(result.items[0]!.label, /standard/);
}

{
  const result = buildSupportProductOptionsFromAccess(access({}), LABELS);
  assert.equal(result.readUnavailable, true);
  assert.equal(result.items.length, 0);
}

{
  const result = buildSupportProductOptionsFromAccess(
    access({
      webKind: "no_module",
      bedrift: "not_licensed",
      salesPartnerCommercial: "not_licensed",
    }),
    LABELS
  );
  assert.equal(result.readUnavailable, false);
  assert.equal(result.items.length, 0);
}

console.log("support-requests/context-dto.test.ts: ok");
