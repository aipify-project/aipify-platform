import assert from "node:assert/strict";
import test from "node:test";

type CookieEntry = { name: string; value: string; maxAge?: number };

/** Minimal carrier that mirrors NextResponse.cookies set/getAll accumulation. */
function createCookieCarrier() {
  const store = new Map<string, CookieEntry>();
  return {
    set(name: string, value: string, options?: { maxAge?: number }) {
      store.set(name, { name, value, maxAge: options?.maxAge });
    },
    get(name: string) {
      return store.get(name);
    },
    getAll() {
      return [...store.values()];
    },
  };
}

/**
 * Documents the required setAll accumulation contract for route-handler cookies.
 * Replacing the carrier between signOut and verifyOtp drops Max-Age=0 clears.
 */
test("auth cookie carrier accumulates sequential setAll batches", () => {
  const carrier = createCookieCarrier();

  carrier.set("sb-access-token.1", "", { maxAge: 0 });
  carrier.set("sb-access-token.0", "session-0", { maxAge: 3600 });
  carrier.set("sb-access-token.1", "session-1", { maxAge: 3600 });

  const names = carrier.getAll().map((cookie) => cookie.name).sort();
  assert.deepEqual(names, ["sb-access-token.0", "sb-access-token.1"]);
  assert.equal(carrier.get("sb-access-token.1")?.value, "session-1");
});

test("replacing the carrier loses prior Max-Age clears (anti-pattern)", () => {
  let carrier = createCookieCarrier();
  carrier.set("sb-access-token.2", "", { maxAge: 0 });

  carrier = createCookieCarrier();
  carrier.set("sb-access-token.0", "session-0", { maxAge: 3600 });

  assert.equal(carrier.get("sb-access-token.2"), undefined);
});
