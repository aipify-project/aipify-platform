import assert from "node:assert/strict";
import test from "node:test";
import {
  createSellerApplyDraftRef,
  loadSellerApplyDraft,
  parseSellerApplyDraftRef,
  saveSellerApplyDraft,
  setSellerApplyDraftStoreForTests,
} from "./application-draft-store";

test("opaque draft ref cookie never contains application fields", async () => {
  const store = new Map<string, string>();
  setSellerApplyDraftStoreForTests(store);
  const created = createSellerApplyDraftRef();
  assert.ok(created);
  assert.doesNotMatch(created.cookieValue, /@|password|applicant/i);
  assert.ok(parseSellerApplyDraftRef(created.cookieValue));
  assert.equal(parseSellerApplyDraftRef(`${created.cookieValue}tamper`), null);

  const saved = await saveSellerApplyDraft({
    id: created.id,
    payload: {
      step: 3,
      email: "applicant@example.com",
      full_name: "Example Applicant",
      password: "secret",
    },
  });
  assert.equal(saved, true);
  const stored = [...store.values()].join(" ");
  assert.doesNotMatch(stored, /applicant@example.com/);
  assert.doesNotMatch(stored, /Example Applicant/);

  const loaded = await loadSellerApplyDraft({ id: created.id });
  assert.equal(loaded?.email, "applicant@example.com");
  assert.equal(loaded?.full_name, "Example Applicant");
  assert.equal(loaded?.password, undefined);
  setSellerApplyDraftStoreForTests(null);
});

test("production draft refs can use the existing server secret fallback", () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    AIPIFY_GP_SELLER_APPLY_DRAFT_SECRET: process.env.AIPIFY_GP_SELLER_APPLY_DRAFT_SECRET,
    PUBLIC_FORM_VERIFICATION_SECRET: process.env.PUBLIC_FORM_VERIFICATION_SECRET,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  const env = process.env as Record<string, string | undefined>;
  env.NODE_ENV = "production";
  delete env.AIPIFY_GP_SELLER_APPLY_DRAFT_SECRET;
  delete env.PUBLIC_FORM_VERIFICATION_SECRET;
  env.SUPABASE_SERVICE_ROLE_KEY = "service-role-fallback-secret";
  try {
    const created = createSellerApplyDraftRef();
    assert.ok(created);
    assert.ok(parseSellerApplyDraftRef(created.cookieValue));
    assert.doesNotMatch(created.cookieValue, /service-role-fallback-secret/);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
  }
});

test("bound draft rejects a different authenticated user", async () => {
  const store = new Map<string, string>();
  setSellerApplyDraftStoreForTests(store);
  const created = createSellerApplyDraftRef();
  assert.ok(created);
  await saveSellerApplyDraft({
    id: created.id,
    payload: { step: 1, email: "a@example.com" },
    boundUserId: "user-a",
  });
  assert.equal(await loadSellerApplyDraft({ id: created.id, userId: "user-b" }), null);
  const ok = await loadSellerApplyDraft({ id: created.id, userId: userA() });
  assert.equal(ok?.email, "a@example.com");
  setSellerApplyDraftStoreForTests(null);
});

function userA() {
  return "user-a";
}
