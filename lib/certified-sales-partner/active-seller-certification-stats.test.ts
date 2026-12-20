import assert from "node:assert/strict";
import test from "node:test";
import { overlayActiveSellerCertificationStats } from "./active-seller-certification-stats";

test("active seller statistics replace historical Core certification counts", () => {
  const overlaid = overlayActiveSellerCertificationStats(
    {
      certified_partners: 3,
      academy: { attempts_total: 4, certifications_active: 8 },
    },
    { certifiedPartners: 1, certificationsActive: 1 },
  );
  assert.equal(overlaid.certified_partners, 1);
  assert.deepEqual(overlaid.academy, { attempts_total: 4, certifications_active: 1 });
});

test("failed overlay leaves Core overview unchanged rather than inventing zeros", () => {
  const original = { academy: { certifications_active: 8 } };
  assert.equal(overlayActiveSellerCertificationStats(original, null), original);
});
