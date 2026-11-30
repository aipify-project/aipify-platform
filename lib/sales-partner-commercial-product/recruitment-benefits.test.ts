import assert from "node:assert/strict";
import { parseRecruitmentBenefitsText } from "./recruitment-benefits";

const sample = `Benefits
Personal seller panel
Personal sales links
Qualified-sale commission

Criteria
18+
No spam
Individual application review`;

const parsed = parseRecruitmentBenefitsText(sample);
assert.equal(parsed.benefits.length, 3);
assert.equal(parsed.criteria.length, 3);
assert.ok(parsed.benefits[0].includes("seller panel"));

const no = parseRecruitmentBenefitsText(`Fordeler
- Panel
Kriterier
- 18+`);
assert.equal(no.benefits.length, 1);
assert.equal(no.criteria.length, 1);

console.log("recruitment-benefits.test.ts: ok");
