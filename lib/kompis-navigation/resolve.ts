import { getKompisNavigationAction, listKompisNavigationActions } from "./registry";
import type {
  KompisNavigationResolveInput,
  KompisNavigationResolveResult,
  KompisResolvedNavigationAction,
} from "./types";
import { isSafeKompisInternalHref } from "./unsafe";

function audienceAllows(
  entryAudiences: readonly string[],
  actorAudiences: readonly string[],
): boolean {
  if (entryAudiences.length === 0) return false;
  return entryAudiences.some((audience) => actorAudiences.includes(audience));
}

function resolveOne(
  actionKey: string,
  input: KompisNavigationResolveInput,
): KompisResolvedNavigationAction | { rejected: string } {
  const entry = getKompisNavigationAction(actionKey);
  if (!entry) return { rejected: actionKey };
  if (!entry.surfaces.includes(input.surface)) {
    return { rejected: actionKey };
  }
  if (!audienceAllows(entry.audiences, input.audiences)) {
    return { rejected: actionKey };
  }
  if (!isSafeKompisInternalHref(entry.href)) {
    return { rejected: actionKey };
  }
  const label = input.t(entry.labelKey);
  const description = entry.descriptionKey ? input.t(entry.descriptionKey) : undefined;
  return {
    actionKey: entry.actionKey,
    href: entry.href,
    label: label && !label.startsWith("platform.") && !label.startsWith("customerApp.")
      ? label
      : entry.actionKey,
    description:
      description &&
      !description.startsWith("platform.") &&
      !description.startsWith("customerApp.")
        ? description
        : undefined,
    iconId: entry.iconId,
    availability: "available",
    surface: input.surface,
  };
}

function matchQueryActionKeys(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matched: string[] = [];
  for (const entry of listKompisNavigationActions()) {
    const haystack = [
      entry.actionKey,
      ...(entry.aliases ?? []),
    ]
      .join(" ")
      .toLowerCase();
    if (entry.aliases?.some((alias) => q.includes(alias.toLowerCase()))) {
      matched.push(entry.actionKey);
      continue;
    }
    if (haystack && q.length >= 4 && haystack.includes(q)) {
      matched.push(entry.actionKey);
    }
  }
  return matched;
}

/**
 * Server-side navigation resolution.
 * Never trusts client-supplied hrefs — only action keys / query → registry.
 */
export function resolveKompisNavigationActions(
  input: KompisNavigationResolveInput,
): KompisNavigationResolveResult {
  const limit = Math.max(1, Math.min(input.limit ?? 4, 8));
  const keys = new Set<string>();
  for (const key of input.actionKeys ?? []) {
    const trimmed = key.trim();
    if (trimmed) keys.add(trimmed);
  }
  if (input.query) {
    for (const key of matchQueryActionKeys(input.query)) keys.add(key);
  }

  const actions: KompisResolvedNavigationAction[] = [];
  const rejectedKeys: string[] = [];
  for (const key of keys) {
    const resolved = resolveOne(key, input);
    if ("rejected" in resolved) {
      rejectedKeys.push(resolved.rejected);
      continue;
    }
    if (actions.some((action) => action.actionKey === resolved.actionKey)) continue;
    actions.push(resolved);
    if (actions.length >= limit) break;
  }

  let status: KompisNavigationResolveResult["status"] = "available";
  if (actions.length === 0) {
    status = keys.size > 0 ? "forbidden" : "unknown";
  }

  return { actions, rejectedKeys, status };
}

export function workspaceToNavigationSurface(
  workspace: string,
): KompisNavigationResolveInput["surface"] {
  switch (workspace) {
    case "platform":
      return "platform";
    case "support":
      return "support";
    case "growth_partner":
      return "growth_partner";
    case "merchant_sales_partner":
      return "merchant_sales_partner";
    case "public":
      return "public";
    case "app":
    default:
      return "app";
  }
}
