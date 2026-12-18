/**
 * SERVER-ONLY: fill company catalog issuer org/country/logo from authorized Core identity.
 * Catalog SQL may still return null org/country until the issuer YES pack is applied.
 */
import "server-only";
import type { EligibleAcademyCatalogResult, EligibleAcademyCourse } from "./eligible-academy-catalog";
import {
  resolveAuthorizedCompanyIssuerIdentity,
  resolveCourseIssuerOrganizationId,
} from "./company-issuer-identity";

async function enrichCourse(course: EligibleAcademyCourse): Promise<EligibleAcademyCourse> {
  if (course.issuer.kind !== "company") return course;

  const organizationId =
    course.issuerOrganizationId ?? (await resolveCourseIssuerOrganizationId(course.courseKey));
  if (!organizationId) return course;

  const identity = await resolveAuthorizedCompanyIssuerIdentity(organizationId);
  if (!identity) return course;

  return {
    ...course,
    issuerOrganizationId: organizationId,
    issuer: {
      kind: "company",
      legalName: identity.legalName || course.issuer.legalName,
      organizationNumber: identity.organizationNumber,
      country: identity.country,
      logoUrl: identity.logoUrl ?? course.issuer.logoUrl,
    },
  };
}

export async function enrichEligibleAcademyCatalogCompanyIssuers(
  catalog: EligibleAcademyCatalogResult,
): Promise<EligibleAcademyCatalogResult> {
  if (!catalog.ready || catalog.courses.length === 0) return catalog;
  const courses = await Promise.all(catalog.courses.map((course) => enrichCourse(course)));
  return { ...catalog, courses };
}
