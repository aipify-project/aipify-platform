import assert from "node:assert/strict";
import {
  CONVERSION_JOURNEY_FIXTURES,
  PUBLIC_CONVERSION_JOURNEY_V3,
  assertConversionJourneyCoreGates,
  conversionEventGateAllows,
} from "./conversion-journey-contract";

const gates = assertConversionJourneyCoreGates();
assert.equal(gates.ok, true);
assert.ok(gates.coreValidatedEvents.includes("purchase"));
assert.ok(gates.coreValidatedEvents.includes("begin_checkout"));

assert.ok(PUBLIC_CONVERSION_JOURNEY_V3.length >= 6);

for (const fixture of CONVERSION_JOURNEY_FIXTURES) {
  for (const step of fixture.events) {
    const allowed = conversionEventGateAllows(step.event, {
      coreValidated: step.coreValidated === true,
    });
    assert.equal(allowed, step.expectGateAllows, `${fixture.name}:${step.event}`);
  }
}

console.log("conversion-journey-contract.test.ts: ok");
