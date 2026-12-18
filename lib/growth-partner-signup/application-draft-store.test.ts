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
