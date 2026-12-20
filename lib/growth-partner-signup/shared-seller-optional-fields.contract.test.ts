import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("canonical APP profile reads optional fields from profile_metadata", () => {
  const src = read("lib/platform/public-seller-canonical-csp.ts");
  assert.match(src, /profile_metadata/);
  assert.match(src, /readSharedSellerOptionalFieldsFromMetadata/);
  assert.match(src, /salesBackground: optionalFields.salesBackground/);
  assert.match(src, /gender: optionalFields.gender/);
});

test("APP applicant status shows sales background and optional gender", () => {
  const panel = read("components/app/sales-partner-commercial/SellerApplicationStatusPanel.tsx");
  assert.match(panel, /submittedSalesBackground/);
  assert.match(panel, /submittedGender/);
  assert.match(panel, /prefer_not_to_say/);
});

test("merchant list never returns gender and detail is tenant scoped", () => {
  const list = read("app/api/app/sales-partner/sellers/route.ts");
  const detail = read("app/api/app/sales-partner/sellers/applications/[id]/route.ts");
  const apply = read("app/api/public/sales-partner/recruitment/apply/route.ts");
  assert.doesNotMatch(list, /gender/);
  assert.match(detail, /get_own_tenant_sales_partner_seller_application_detail/);
  assert.match(detail, /settings.view/);
  assert.match(detail, /owner_tenant_id !== organizationId/);
  assert.match(detail, /program_id !== commercial.snapshot.program.programId/);
  assert.match(apply, /p_slug: slug/);
  assert.match(apply, /PUBLIC_RECRUITMENT_APPLY_ACTIVATED/);
});

test("merchant persist SQL binds published landing, tenant and program", () => {
  const sql = read("supabase/migrations/candidates/20261220150000_shared_seller_optional_application_fields_v1.sql");
  assert.match(sql, /l.slug = v_slug/);
  assert.match(sql, /l.owner_tenant_id = a.owner_tenant_id/);
  assert.match(sql, /l.program_id = a.program_id/);
  assert.match(sql, /a.status = 'pending'/);
  assert.match(sql, /get_own_tenant_sales_partner_seller_application_detail/);
  assert.match(sql, /grant execute on function public.persist_own_public_seller_optional_application_fields/);
  assert.match(sql, /to authenticated;/);
  assert.doesNotMatch(
    sql,
    /grant execute on function public.persist_own_public_seller_optional_application_fields\(text, text, text, text, text, text\) to anon/,
  );
});

test("public persist remains own-profile only", () => {
  const sql = read("supabase/migrations/candidates/20261220150000_shared_seller_optional_application_fields_v1.sql");
  assert.match(sql, /where auth_user_id = v_auth/);
});
