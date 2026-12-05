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

/** Provisional bootstrap only — replaced by Core-managed tree after YES apply. */
export const PLATFORM_KNOWLEDGE_CATEGORY_BOOTSTRAP: readonly KnowledgeCategoryNode[] = [
  { key: "general", label: "General", parentKey: null, archived: false, sortOrder: 10 },
  { key: "install", label: "Install", parentKey: null, archived: false, sortOrder: 20 },
  { key: "subscription", label: "Subscription", parentKey: null, archived: false, sortOrder: 30 },
  { key: "team", label: "Team", parentKey: null, archived: false, sortOrder: 40 },
  { key: "support", label: "Support", parentKey: null, archived: false, sortOrder: 50 },
  { key: "onboarding", label: "Onboarding", parentKey: null, archived: false, sortOrder: 60 },
  { key: "academy", label: "Academy", parentKey: null, archived: false, sortOrder: 70 },
  { key: "billing", label: "Billing", parentKey: null, archived: false, sortOrder: 80 },
  { key: "security", label: "Security", parentKey: null, archived: false, sortOrder: 90 },
] as const;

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
