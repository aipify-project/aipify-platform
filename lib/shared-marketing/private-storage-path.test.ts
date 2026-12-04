import assert from "node:assert/strict";
import {
  assertSalesPartnerPrivateUploadBytes,
  buildSalesPartnerPrivateObjectPath,
  sanitizeSalesPartnerPrivateFilename,
  sellerMayAccessPrivateMaterial,
  SALES_PARTNER_PRIVATE_OBJECT_PATH_PATTERN,
} from "./private-storage-path";

const tenant = "00000000-0000-4000-8000-00000000a001";
const program = "00000000-0000-4000-8000-00000000c001";
const asset = "00000000-0000-4000-8000-00000000a601";

const path = buildSalesPartnerPrivateObjectPath({
  programKind: "tenant_commercial",
  ownerTenantId: tenant,
  programId: program,
  category: "document_pdf",
  assetId: asset,
  safeFilename: "brochure.pdf",
});
assert.match(path, SALES_PARTNER_PRIVATE_OBJECT_PATH_PATTERN);
assert.doesNotMatch(path, /\.\./);

assert.equal(sanitizeSalesPartnerPrivateFilename("../evil.pdf"), null);
assert.equal(sanitizeSalesPartnerPrivateFilename("ok.pptx"), "ok.pptx");
assert.equal(sanitizeSalesPartnerPrivateFilename("bad.html"), null);

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
assert.equal(
  assertSalesPartnerPrivateUploadBytes({
    bytes: png,
    declaredMime: "image/png",
    filename: "hero.png",
  }).ok,
  true,
);

assert.equal(
  assertSalesPartnerPrivateUploadBytes({
    bytes: Uint8Array.from([0x3c, 0x68, 0x74, 0x6d, 0x6c]),
    declaredMime: "image/png",
    filename: "x.png",
  }).ok,
  false,
);

assert.deepEqual(
  sellerMayAccessPrivateMaterial({
    membershipStatus: "inactive",
    membershipRole: "seller",
    materialStatus: "published",
    materialProgramKind: "tenant_commercial",
    actorProgramKind: "tenant_commercial",
  }),
  { ok: false, reason: "seller_not_active" },
);

assert.deepEqual(
  sellerMayAccessPrivateMaterial({
    membershipStatus: "active",
    membershipRole: "seller",
    materialStatus: "published",
    materialProgramKind: "tenant_commercial",
    actorProgramKind: "growth_partners_csp",
  }),
  { ok: false, reason: "program_kind_isolation" },
);

assert.equal(
  sellerMayAccessPrivateMaterial({
    membershipStatus: "active",
    membershipRole: "seller",
    materialStatus: "published",
    materialProgramKind: "tenant_commercial",
    actorProgramKind: "tenant_commercial",
  }).ok,
  true,
);

console.log("shared-marketing/private-storage-path.test.ts: ok");
