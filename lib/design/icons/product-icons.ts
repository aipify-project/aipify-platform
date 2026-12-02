import {
  ArrowUpCircle,
  Blocks,
  Building2,
  ChartNoAxesCombined,
  KeyRound,
  MessagesSquare,
  Package,
  Palette,
  Repeat,
  ShoppingBag,
} from "lucide-react";
import type { AipifyIconDefinition } from "./types";

export const AIPIFY_PRODUCT_ICONS = {
  "product.kompis_web": { glyph: "messages-square", component: MessagesSquare },
  "product.kompis_business": { glyph: "building-2", component: Building2 },
  "product.sales_partner": { glyph: "chart-no-axes-combined", component: ChartNoAxesCombined },
  "product.design_pack": { glyph: "palette", component: Palette },
  "product.generic": { glyph: "package", component: Package },
  "product.store": { glyph: "shopping-bag", component: ShoppingBag },
  "product.modules": { glyph: "blocks", component: Blocks },
  "product.upgrade": { glyph: "arrow-up-circle", component: ArrowUpCircle },
  "product.subscription": { glyph: "repeat", component: Repeat },
  "product.license": { glyph: "key-round", component: KeyRound },
} as const satisfies Readonly<Record<`product.${string}`, AipifyIconDefinition>>;

export type AipifyProductIconId = keyof typeof AIPIFY_PRODUCT_ICONS;

export function resolveAipifyProductIcon(id: string | null | undefined): AipifyIconDefinition {
  return id && Object.hasOwn(AIPIFY_PRODUCT_ICONS, id)
    ? AIPIFY_PRODUCT_ICONS[id as AipifyProductIconId]
    : AIPIFY_PRODUCT_ICONS["product.generic"];
}
