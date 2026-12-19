import assert from "node:assert/strict";
import test from "node:test";
import { parseDocumentedRegistrationSource } from "./registration-source";
import {
  filterUserRegistryRows,
  mapAuthUserToRegistryRow,
  paginateUserRegistryRows,
} from "./user-registry";

test("registration source never guesses from empty metadata", () => {
  assert.deepEqual(parseDocumentedRegistrationSource({}), {
    readState: "ready",
    sourceKey: null,
  });
  assert.deepEqual(parseDocumentedRegistrationSource(null), {
    readState: "ready",
    sourceKey: null,
  });
  assert.equal(
    parseDocumentedRegistrationSource({ registration_source: "self_service_wizard" }).sourceKey,
    "self_service_wizard",
  );
});

test("free auth users without membership stay in the registry", () => {
  const row = mapAuthUserToRegistryRow({
    id: "11111111-1111-4111-8111-111111111111",
    email: "person@example.com",
    created_at: "2026-12-19T10:00:00.000Z",
    email_confirmed_at: "2026-12-19T10:01:00.000Z",
    user_metadata: { full_name: "Example Person" },
  });
  assert.ok(row);
  assert.equal(row?.memberships.length, 0);
  assert.equal(row?.emailConfirmed, true);
  assert.equal(row?.fullName, "Example Person");
});

test("user registry search and pagination stay deterministic", () => {
  const rows = [
    mapAuthUserToRegistryRow({
      id: "11111111-1111-4111-8111-111111111111",
      email: "alpha@example.com",
    }),
    mapAuthUserToRegistryRow({
      id: "22222222-2222-4222-8222-222222222222",
      email: "beta@example.com",
    }),
  ].filter((row): row is NonNullable<typeof row> => row !== null);

  const filtered = filterUserRegistryRows(rows, "beta");
  assert.equal(filtered.length, 1);
  const page = paginateUserRegistryRows(rows, 1, 1);
  assert.equal(page.rows.length, 1);
  assert.equal(page.pageCount, 2);
});
