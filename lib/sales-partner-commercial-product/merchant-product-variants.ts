/**
 * Merchant product options + sellable variants (packs, sizes, colors, custom attributes).
 * Combinations are explicit — never auto-expand unwanted SKUs.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";

/** Fail-closed until Staging SQL YES + named env flag. */
export const MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED",
  false,
);

export type MerchantProductOptionDef = {
  optionKey: string;
  label: string;
  values: Array<{ valueKey: string; label: string }>;
};

export type MerchantProductVariantRow = {
  variantKey: string;
  /** optionKey → valueKey */
  selection: Record<string, string>;
  label: string;
  sku: string | null;
  referencePriceMajor: number | null;
  currency: string;
  /** null = inherit product commission */
  commissionMode: "inherit" | "fixed" | "percent";
  fixedAmountMajor: number | null;
  percentRate: number | null;
  available: boolean;
  salesPageUrl: string | null;
  externalVariantId: string | null;
};

export type MerchantProductVariantsState = {
  options: MerchantProductOptionDef[];
  variants: MerchantProductVariantRow[];
};

export function emptyMerchantProductVariants(): MerchantProductVariantsState {
  return { options: [], variants: [] };
}

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

export function buildVariantLabel(
  options: MerchantProductOptionDef[],
  selection: Record<string, string>,
): string {
  const parts: string[] = [];
  for (const option of options) {
    const valueKey = selection[option.optionKey];
    const value = option.values.find((v) => v.valueKey === valueKey);
    if (value) parts.push(value.label);
  }
  return parts.join(" / ") || "Default";
}

/** Cartesian product of option values — caller must confirm before persist. */
export function previewVariantCombinations(
  options: MerchantProductOptionDef[],
  currency: string,
): MerchantProductVariantRow[] {
  const active = options.filter((o) => o.values.length > 0);
  if (active.length === 0) return [];

  let combos: Array<Record<string, string>> = [{}];
  for (const option of active) {
    const next: Array<Record<string, string>> = [];
    for (const base of combos) {
      for (const value of option.values) {
        next.push({ ...base, [option.optionKey]: value.valueKey });
      }
    }
    combos = next;
  }

  return combos.map((selection) => {
    const label = buildVariantLabel(active, selection);
    const variantKey =
      Object.entries(selection)
        .map(([k, v]) => `${k}_${v}`)
        .join("__")
        .slice(0, 120) || "default";
    return {
      variantKey,
      selection,
      label,
      sku: null,
      referencePriceMajor: null,
      currency: currency.toUpperCase() || "NOK",
      commissionMode: "inherit",
      fixedAmountMajor: null,
      percentRate: null,
      available: true,
      salesPageUrl: null,
      externalVariantId: null,
    };
  });
}

export function addOptionDef(
  state: MerchantProductVariantsState,
  label: string,
): MerchantProductVariantsState {
  const trimmed = label.trim();
  if (!trimmed) return state;
  const optionKey = slugify(trimmed) || `option_${state.options.length + 1}`;
  if (state.options.some((o) => o.optionKey === optionKey)) return state;
  return {
    ...state,
    options: [...state.options, { optionKey, label: trimmed, values: [] }],
  };
}

export function addOptionValue(
  state: MerchantProductVariantsState,
  optionKey: string,
  label: string,
): MerchantProductVariantsState {
  const trimmed = label.trim();
  if (!trimmed) return state;
  const valueKey = slugify(trimmed) || `value_${Date.now()}`;
  return {
    ...state,
    options: state.options.map((option) => {
      if (option.optionKey !== optionKey) return option;
      if (option.values.some((v) => v.valueKey === valueKey || v.label === trimmed)) {
        return option;
      }
      return { ...option, values: [...option.values, { valueKey, label: trimmed }] };
    }),
  };
}

export function validateMerchantProductVariants(
  state: MerchantProductVariantsState,
): string[] {
  const issues: string[] = [];
  const optionKeys = new Set<string>();
  for (const option of state.options) {
    if (!option.optionKey || !option.label.trim()) issues.push("option_label_required");
    if (optionKeys.has(option.optionKey)) issues.push("option_key_duplicate");
    optionKeys.add(option.optionKey);
    if (option.values.length === 0) issues.push(`option_values_required:${option.optionKey}`);
  }

  const variantKeys = new Set<string>();
  for (const variant of state.variants) {
    if (!variant.variantKey) issues.push("variant_key_required");
    if (variantKeys.has(variant.variantKey)) issues.push("variant_key_duplicate");
    variantKeys.add(variant.variantKey);
    if (!/^[A-Z]{3}$/.test(variant.currency)) issues.push("variant_currency_invalid");
    if (variant.commissionMode === "fixed" && variant.fixedAmountMajor == null) {
      issues.push("variant_fixed_amount_required");
    }
    if (variant.commissionMode === "percent") {
      if (variant.percentRate == null || variant.percentRate < 0 || variant.percentRate > 100) {
        issues.push("variant_percent_invalid");
      }
    }
    if (variant.sku) {
      const dup = state.variants.filter((v) => v.sku && v.sku === variant.sku);
      if (dup.length > 1) issues.push("variant_sku_duplicate");
    }
  }
  return [...new Set(issues)];
}

export function parseMerchantProductVariants(raw: unknown): MerchantProductVariantsState {
  if (!raw || typeof raw !== "object") return emptyMerchantProductVariants();
  const bag = raw as Record<string, unknown>;
  const optionsRaw = Array.isArray(bag.options) ? bag.options : [];
  const variantsRaw = Array.isArray(bag.variants) ? bag.variants : [];
  const options: MerchantProductOptionDef[] = [];
  for (const item of optionsRaw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const optionKey = typeof row.optionKey === "string" ? row.optionKey : "";
    const label = typeof row.label === "string" ? row.label : "";
    const valuesRaw = Array.isArray(row.values) ? row.values : [];
    const values: MerchantProductOptionDef["values"] = [];
    for (const value of valuesRaw) {
      if (!value || typeof value !== "object") continue;
      const v = value as Record<string, unknown>;
      if (typeof v.valueKey === "string" && typeof v.label === "string") {
        values.push({ valueKey: v.valueKey, label: v.label });
      }
    }
    if (optionKey && label) options.push({ optionKey, label, values });
  }
  const variants: MerchantProductVariantRow[] = [];
  for (const item of variantsRaw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const selectionSource =
      row.selection && typeof row.selection === "object"
        ? row.selection
        : row.optionValues && typeof row.optionValues === "object"
          ? row.optionValues
          : null;
    const selection = selectionSource
      ? Object.fromEntries(
          Object.entries(selectionSource as Record<string, unknown>).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : {};
    const commissionMode =
      row.commissionMode === "fixed" || row.commissionMode === "percent"
        ? row.commissionMode
        : "inherit";
    const variantKey = typeof row.variantKey === "string" ? row.variantKey : "default";
    const explicitLabel = typeof row.label === "string" ? row.label.trim() : "";
    const derivedLabel = buildVariantLabel(options, selection);
    variants.push({
      variantKey,
      selection,
      label: explicitLabel || (derivedLabel !== "Default" ? derivedLabel : variantKey),
      sku: typeof row.sku === "string" ? row.sku : null,
      referencePriceMajor:
        typeof row.referencePriceMajor === "number" ? row.referencePriceMajor : null,
      currency:
        typeof row.currency === "string" && /^[A-Za-z]{3}$/.test(row.currency)
          ? row.currency.toUpperCase()
          : "NOK",
      commissionMode,
      fixedAmountMajor:
        typeof row.fixedAmountMajor === "number" ? row.fixedAmountMajor : null,
      percentRate: typeof row.percentRate === "number" ? row.percentRate : null,
      available: row.available !== false,
      salesPageUrl: typeof row.salesPageUrl === "string" ? row.salesPageUrl : null,
      externalVariantId:
        typeof row.externalVariantId === "string" ? row.externalVariantId : null,
    });
  }
  return { options, variants };
}
