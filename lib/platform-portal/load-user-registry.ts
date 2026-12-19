import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  USER_REGISTRY_LIST_CAP,
  mapAuthUserToRegistryRow,
  type UserRegistryMembership,
  type UserRegistryPayload,
  type UserRegistryRow,
} from "./user-registry";

const LIST_PAGE_SIZE = 100;
const MAX_PAGES = Math.ceil(USER_REGISTRY_LIST_CAP / LIST_PAGE_SIZE);

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function loadPlatformUserRegistry(
  admin: SupabaseClient,
): Promise<UserRegistryPayload> {
  const authUsers: User[] = [];
  let truncated = false;
  let reportedTotal: number | null = null;

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: LIST_PAGE_SIZE,
    });
    if (error) {
      throw new Error("user_registry_unavailable");
    }
    const batch = data.users ?? [];
    authUsers.push(...batch);
    if (typeof data.total === "number") reportedTotal = data.total;
    if (batch.length < LIST_PAGE_SIZE) break;
    if (page === MAX_PAGES && batch.length === LIST_PAGE_SIZE) truncated = true;
  }

  const authIds = authUsers.map((user) => user.id);
  const membershipsByAuth = await loadMemberships(admin, authIds);
  const sellerAuthIds = await loadSellerAuthIds(admin, authIds);

  const users: UserRegistryRow[] = [];
  for (const user of authUsers) {
    const row = mapAuthUserToRegistryRow({
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
      email_confirmed_at: user.email_confirmed_at,
      user_metadata: (user.user_metadata ?? {}) as Record<string, unknown>,
      memberships: membershipsByAuth.get(user.id) ?? [],
      sellerProfile: sellerAuthIds.has(user.id),
    });
    if (row) users.push(row);
  }

  users.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  return {
    users,
    total: truncated ? null : reportedTotal ?? users.length,
    truncated,
    generatedAt: new Date().toISOString(),
  };
}

async function loadMemberships(
  admin: SupabaseClient,
  authIds: string[],
): Promise<Map<string, UserRegistryMembership[]>> {
  const map = new Map<string, UserRegistryMembership[]>();
  if (authIds.length === 0) return map;

  const { data, error } = await admin
    .from("users")
    .select("auth_user_id, company_id, role")
    .in("auth_user_id", authIds);
  if (error || !data) return map;

  const companyIds = [
    ...new Set(
      data
        .map((row) => text((row as { company_id?: unknown }).company_id))
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const companyNames = new Map<string, string>();
  if (companyIds.length > 0) {
    const companies = await admin.from("companies").select("id, name").in("id", companyIds);
    for (const row of companies.data ?? []) {
      const id = text((row as { id?: unknown }).id);
      const name = text((row as { name?: unknown }).name);
      if (id && name) companyNames.set(id, name);
    }
  }

  for (const raw of data) {
    const row = raw as { auth_user_id?: unknown; company_id?: unknown; role?: unknown };
    const authUserId = text(row.auth_user_id);
    const companyId = text(row.company_id);
    if (!authUserId || !companyId) continue;
    const list = map.get(authUserId) ?? [];
    list.push({
      companyId,
      companyName: companyNames.get(companyId) ?? null,
      role: text(row.role),
    });
    map.set(authUserId, list);
  }
  return map;
}

async function loadSellerAuthIds(
  admin: SupabaseClient,
  authIds: string[],
): Promise<Set<string>> {
  const found = new Set<string>();
  if (authIds.length === 0) return found;
  const { data, error } = await admin
    .from("csp_partner_profiles")
    .select("auth_user_id")
    .in("auth_user_id", authIds);
  if (error || !data) return found;
  for (const raw of data) {
    const id = text((raw as { auth_user_id?: unknown }).auth_user_id);
    if (id) found.add(id);
  }
  return found;
}
