export type PublicSellerApplicationRow = {
  profileId: string;
  organizationId: string | null;
  customerNumber: string | null;
  fullName: string | null;
  companyName: string | null;
  email: string | null;
  country: string | null;
  partnerStatus: string | null;
  certificationStatus: string | null;
  trainingProgressPct: number | null;
  createdAt: string | null;
  applicationReference: string | null;
};

export type PublicSellerApplicationsView = {
  total: number;
  applications: PublicSellerApplicationRow[];
  privacyNote: string | null;
};

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parsePublicSellerApplications(body: unknown): PublicSellerApplicationsView | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const row = body as Record<string, unknown>;
  if (row.ok !== true) return null;
  const applicationsRaw = Array.isArray(row.applications) ? row.applications : [];
  const applications: PublicSellerApplicationRow[] = [];
  for (const item of applicationsRaw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const profileId = asString(record.profile_id);
    if (!profileId) continue;
    applications.push({
      profileId,
      organizationId: asString(record.organization_id),
      customerNumber: asString(record.customer_number),
      fullName: asString(record.full_name),
      companyName: asString(record.company_name),
      email: asString(record.email),
      country: asString(record.country),
      partnerStatus: asString(record.partner_status),
      certificationStatus: asString(record.certification_status),
      trainingProgressPct: asNumber(record.training_progress_pct),
      createdAt: asString(record.created_at),
      applicationReference:
        asString(record.application_reference) ??
        asString(record.customer_number) ??
        `SEL-${profileId.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
    });
  }
  const total = asNumber(row.total);
  return {
    total: total !== null && total >= 0 ? Math.floor(total) : applications.length,
    applications,
    privacyNote: asString(row.privacy_note),
  };
}

export function publicSellerApplicationMatchesQuery(
  row: PublicSellerApplicationRow,
  query: string | null | undefined,
): boolean {
  const q = query?.trim().toLowerCase() ?? "";
  if (!q) return true;
  const haystack = [
    row.applicationReference,
    row.customerNumber,
    row.fullName,
    row.companyName,
    row.email,
    row.country,
    row.profileId,
    `SEL-${row.profileId.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export function publicSellerApplicationMatchesRef(
  row: PublicSellerApplicationRow,
  applicationRef: string | null | undefined,
): boolean {
  const ref = applicationRef?.trim();
  if (!ref) return false;
  const derived = `SEL-${row.profileId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  return (
    row.applicationReference === ref ||
    row.customerNumber === ref ||
    row.profileId === ref ||
    derived === ref.toUpperCase()
  );
}

export function publicSellerPartnerStatusKind(
  status: string | null,
): "needs_attention" | "waiting" | "verified" | "restricted" | "information" {
  switch ((status ?? "").trim()) {
    case "certification_required":
    case "pending":
    case "registered":
    case "under_review":
    case "needs_information":
      return "needs_attention";
    case "approved":
    case "certified":
    case "active":
      return "verified";
    case "suspended":
    case "rejected":
      return "restricted";
    default:
      return "information";
  }
}
