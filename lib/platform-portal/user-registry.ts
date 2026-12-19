/**
 * Platform user registry — distinct auth identities.
 * Free accounts without a company remain visible. Counts never treat unknown as 0.
 */

export const USER_REGISTRY_PAGE_SIZE = 25;
export const USER_REGISTRY_LIST_CAP = 2000;

export type UserRegistryMembership = {
  companyId: string;
  companyName: string | null;
  role: string | null;
};

export type UserRegistryRow = {
  authUserId: string;
  email: string | null;
  fullName: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  memberships: UserRegistryMembership[];
  sellerProfile: boolean;
};

export type UserRegistryPayload = {
  users: UserRegistryRow[];
  total: number | null;
  truncated: boolean;
  generatedAt: string;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function mapAuthUserToRegistryRow(input: {
  id: string;
  email?: string | null;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
  memberships?: UserRegistryMembership[];
  sellerProfile?: boolean;
}): UserRegistryRow | null {
  const authUserId = text(input.id);
  if (!authUserId) return null;
  const metadata = input.user_metadata ?? {};
  return {
    authUserId,
    email: text(input.email),
    fullName: text(metadata.full_name) ?? text(metadata.name),
    createdAt: text(input.created_at),
    lastSignInAt: text(input.last_sign_in_at),
    emailConfirmed: Boolean(text(input.email_confirmed_at)),
    memberships: input.memberships ?? [],
    sellerProfile: input.sellerProfile === true,
  };
}

export function filterUserRegistryRows(
  rows: UserRegistryRow[],
  query: string,
): UserRegistryRow[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => {
    const haystack = [
      row.email,
      row.fullName,
      row.authUserId,
      ...row.memberships.map((item) => item.companyName),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function paginateUserRegistryRows(
  rows: UserRegistryRow[],
  page: number,
  pageSize = USER_REGISTRY_PAGE_SIZE,
): { rows: UserRegistryRow[]; page: number; pageCount: number } {
  const safePageSize = pageSize > 0 ? pageSize : USER_REGISTRY_PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(rows.length / safePageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const start = (safePage - 1) * safePageSize;
  return {
    rows: rows.slice(start, start + safePageSize),
    page: safePage,
    pageCount,
  };
}
