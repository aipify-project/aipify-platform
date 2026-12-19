import assert from "node:assert/strict";
import {
  inviteeEmailMatchesSession,
  sessionEmailIsConfirmed,
} from "./invite-email-bind";

assert.equal(
  sessionEmailIsConfirmed({ email: "seller@example.com", emailConfirmedAt: "2026-12-19T00:00:00Z" }),
  true,
);
assert.equal(sessionEmailIsConfirmed({ email: "seller@example.com", emailConfirmedAt: null }), false);
assert.equal(
  inviteeEmailMatchesSession({
    inviteeEmail: "Seller@Example.com",
    sessionEmail: "seller@example.com",
    emailConfirmedAt: "2026-12-19T00:00:00Z",
  }),
  true,
);
assert.equal(
  inviteeEmailMatchesSession({
    inviteeEmail: "invitee@example.com",
    sessionEmail: "other@example.com",
    emailConfirmedAt: "2026-12-19T00:00:00Z",
  }),
  false,
);
assert.equal(
  inviteeEmailMatchesSession({
    inviteeEmail: "invitee@example.com",
    sessionEmail: "invitee@example.com",
    emailConfirmedAt: null,
  }),
  false,
);

console.log("invite-email-bind.test.ts: ok");
