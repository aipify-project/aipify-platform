import {
  ArrowUpCircle,
  Blocks,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  Database,
  Globe,
  KeyRound,
  MessagesSquare,
  Package,
  PackagePlus,
  Palette,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  UserPlus,
} from "lucide-react";
import type { AipifyIconDefinition } from "./types";

export const AIPIFY_PRODUCT_ICONS = {
  "product.kompis_web": { glyph: "messages-square", component: MessagesSquare },
  "product.kompis_business": { glyph: "building-2", component: Building2 },
  "product.sales_partner": { glyph: "chart-no-axes-combined", component: ChartNoAxesCombined },
  "product.design_pack": { glyph: "palette", component: Palette },
  "product.booking": { glyph: "calendar-days", component: CalendarDays },
  "product.rental": { glyph: "key-round", component: KeyRound },
  "product.storage": { glyph: "database", component: Database },
  "product.faq_space": { glyph: "circle-help", component: CircleHelp },
  "product.product_space": { glyph: "package-plus", component: PackagePlus },
  "product.extra_domain": { glyph: "globe", component: Globe },
  "product.extra_employee": { glyph: "user-plus", component: UserPlus },
  "product.generic": { glyph: "package", component: Package },
  "product.store": { glyph: "shopping-bag", component: ShoppingBag },
  "product.cart": { glyph: "shopping-cart", component: ShoppingCart },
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
