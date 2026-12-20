import assert from "node:assert/strict";
import test from "node:test";
import { isMissingAcademyRpcError, isNoTenantAcademyError } from "./legacy-rpc";
import { emptyLearnerCatalog } from "./learner-catalog";

test("missing Academy RPC or schema is distinct from permission and transport errors", () => {
  assert.equal(isMissingAcademyRpcError("Could not find the function public.get_academy_dashboard"), true);
  assert.equal(isMissingAcademyRpcError("function public.get_academy_dashboard() does not exist"), true);
  assert.equal(isMissingAcademyRpcError('relation "academy_courses" does not exist'), true);
  assert.equal(isMissingAcademyRpcError('type "public.academy_settings" does not exist'), true);
  assert.equal(isMissingAcademyRpcError("PGRST202"), true);
  assert.equal(isMissingAcademyRpcError("permission denied for function get_academy_dashboard"), false);
  assert.equal(isMissingAcademyRpcError("Unauthorized"), false);
  assert.equal(isMissingAcademyRpcError("JWT expired"), false);
  assert.equal(isMissingAcademyRpcError("Failed to fetch"), false);
});

test("missing tenant context is distinct from missing Academy RPC errors", () => {
  assert.equal(isNoTenantAcademyError("No tenant context"), true);
  assert.equal(isNoTenantAcademyError("no tenant context"), true);
  assert.equal(isNoTenantAcademyError("Could not find the function public.get_academy_dashboard"), false);
  assert.equal(isMissingAcademyRpcError("No tenant context"), false);
});

test("empty learner catalog is an honest zero state, not a fabricated course list", () => {
  const catalog = emptyLearnerCatalog();
  assert.equal(catalog.has_customer, true);
  assert.equal(catalog.courses.length, 0);
  assert.equal(catalog.course_progress.length, 0);
  assert.equal(catalog.studio_distribution_available, false);
});
