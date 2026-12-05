/**
 * Platform Knowledge category / subcategory tree.
 * Final persistence requires Core YES (platform_knowledge_categories RPCs).
 * Bootstrap seed is provisional — never treat as the permanent hardcoded registry.
 * Runtime validation accepts the active tree (seed + session overlays).
 */

export type KnowledgeCategoryNode = {
  key: string;
  label: string;
  parentKey: string | null;
  archived: boolean;
  sortOrder: number;
};

/**
 * Provisional bootstrap mirrors Core seed keys (including acceptance subcategories).
 * Runtime prefers Core `list_platform_knowledge_categories` when available.
 */
export const PLATFORM_KNOWLEDGE_CATEGORY_BOOTSTRAP: readonly KnowledgeCategoryNode[] = [
  { key: "general", label: "General", parentKey: null, archived: false, sortOrder: 10 },
  { key: "install", label: "Install", parentKey: null, archived: false, sortOrder: 20 },
  { key: "wordpress", label: "WordPress", parentKey: "install", archived: false, sortOrder: 21 },
  { key: "subscription", label: "Subscription", parentKey: null, archived: false, sortOrder: 30 },
  { key: "plans", label: "Plans", parentKey: "subscription", archived: false, sortOrder: 31 },
  { key: "team", label: "Team", parentKey: null, archived: false, sortOrder: 40 },
  { key: "roles", label: "Roles", parentKey: "team", archived: false, sortOrder: 41 },
  { key: "support", label: "Support", parentKey: null, archived: false, sortOrder: 50 },
  { key: "tickets", label: "Tickets", parentKey: "support", archived: false, sortOrder: 51 },
  { key: "onboarding", label: "Onboarding", parentKey: null, archived: false, sortOrder: 60 },
  { key: "first-login", label: "First login", parentKey: "onboarding", archived: false, sortOrder: 61 },
  { key: "academy", label: "Academy", parentKey: null, archived: false, sortOrder: 70 },
  { key: "billing", label: "Billing", parentKey: null, archived: false, sortOrder: 80 },
  { key: "security", label: "Security", parentKey: null, archived: false, sortOrder: 90 },
  { key: "mfa", label: "MFA", parentKey: "security", archived: false, sortOrder: 91 },
] as const;

export function createCoreCategoryRegistry(
  nodes: readonly KnowledgeCategoryNode[],
): KnowledgeCategoryRegistry {
  return {
    persistence: "core",
    nodes: [...nodes].sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key)),
  };
}

export type KnowledgeCategoryRegistry = {
  persistence: "bootstrap_session" | "core";
  nodes: KnowledgeCategoryNode[];
};

export function createBootstrapCategoryRegistry(
  overlay: readonly KnowledgeCategoryNode[] = [],
): KnowledgeCategoryRegistry {
  const byKey = new Map<string, KnowledgeCategoryNode>();
  for (const node of PLATFORM_KNOWLEDGE_CATEGORY_BOOTSTRAP) {
    byKey.set(node.key, { ...node });
  }
  for (const node of overlay) {
    byKey.set(node.key, { ...node });
  }
  return {
    persistence: "bootstrap_session",
    nodes: [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key)),
  };
}

export function listActiveCategoryKeys(registry: KnowledgeCategoryRegistry): string[] {
  return registry.nodes.filter((node) => !node.archived && !node.parentKey).map((node) => node.key);
}

export function listActiveSubcategoryKeys(
  registry: KnowledgeCategoryRegistry,
  parentKey: string,
): string[] {
  return registry.nodes
    .filter((node) => !node.archived && node.parentKey === parentKey)
    .map((node) => node.key);
}

export function isKnownCategoryKey(
  registry: KnowledgeCategoryRegistry,
  key: string,
): boolean {
  const node = registry.nodes.find((entry) => entry.key === key);
  return Boolean(node && !node.archived && !node.parentKey);
}

export function isKnownSubcategoryKey(
  registry: KnowledgeCategoryRegistry,
  categoryKey: string,
  subcategoryKey: string,
): boolean {
  if (!subcategoryKey) return true;
  const node = registry.nodes.find((entry) => entry.key === subcategoryKey);
  return Boolean(node && !node.archived && node.parentKey === categoryKey);
}

/** Nudge sort order for sibling categories (same parent). */
export function reorderCategoryNode(
  registry: KnowledgeCategoryRegistry,
  key: string,
  direction: "up" | "down",
): KnowledgeCategoryRegistry {
  const target = registry.nodes.find((node) => node.key === key);
  if (!target || target.archived) return registry;
  const siblings = registry.nodes
    .filter((node) => !node.archived && node.parentKey === target.parentKey)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key));
  const index = siblings.findIndex((node) => node.key === key);
  if (index < 0) return registry;
  const swapWith = direction === "up" ? siblings[index - 1] : siblings[index + 1];
  if (!swapWith) return registry;
  const nextOrder = swapWith.sortOrder;
  const nodes = registry.nodes.map((node) => {
    if (node.key === target.key) return { ...node, sortOrder: nextOrder };
    if (node.key === swapWith.key) return { ...node, sortOrder: target.sortOrder };
    return node;
  });
  return {
    ...registry,
    nodes: nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key)),
  };
}

export function upsertCategoryNode(
  registry: KnowledgeCategoryRegistry,
  input: {
    key: string;
    label: string;
    parentKey?: string | null;
    archived?: boolean;
  },
): KnowledgeCategoryRegistry {
  const key = input.key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  if (!key) return registry;
  const nodes = [...registry.nodes];
  const index = nodes.findIndex((node) => node.key === key);
  const next: KnowledgeCategoryNode = {
    key,
    label: input.label.trim() || key,
    parentKey: input.parentKey ?? null,
    archived: input.archived ?? false,
    sortOrder: index >= 0 ? nodes[index]!.sortOrder : (nodes.length + 1) * 10,
  };
  if (index >= 0) nodes[index] = next;
  else nodes.push(next);
  return {
    ...registry,
    nodes: nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key)),
  };
}

export function renameCategoryNode(
  registry: KnowledgeCategoryRegistry,
  key: string,
  label: string,
): KnowledgeCategoryRegistry {
  return upsertCategoryNode(registry, {
    key,
    label,
    parentKey: registry.nodes.find((node) => node.key === key)?.parentKey ?? null,
    archived: registry.nodes.find((node) => node.key === key)?.archived ?? false,
  });
}

export function archiveCategoryNode(
  registry: KnowledgeCategoryRegistry,
  key: string,
): KnowledgeCategoryRegistry {
  const node = registry.nodes.find((entry) => entry.key === key);
  if (!node) return registry;
  return upsertCategoryNode(registry, {
    key,
    label: node.label,
    parentKey: node.parentKey,
    archived: true,
  });
}

export function categoryTreeRoots(registry: KnowledgeCategoryRegistry): KnowledgeCategoryNode[] {
  return registry.nodes.filter((node) => !node.parentKey && !node.archived);
}

export function categoryChildren(
  registry: KnowledgeCategoryRegistry,
  parentKey: string,
): KnowledgeCategoryNode[] {
  return registry.nodes.filter((node) => node.parentKey === parentKey && !node.archived);
}
