import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import * as lucide from "lucide-react";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS } from "./index";
import { AIPIFY_PRODUCT_ICONS, resolveAipifyProductIcon } from "./product-icons";
import { AIPIFY_STATUS_ICONS } from "./status-icons";

test("all semantic IDs resolve to the declared Lucide export", () => {
  const groups = new Map<string, number>();
  for (const [id, icon] of Object.entries(AIPIFY_ICONS)) {
    const [group] = id.split(".");
    groups.set(group, (groups.get(group) ?? 0) + 1);
    const exportName = icon.glyph
      .split("-")
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join("") as keyof typeof lucide;
    assert.ok(icon.component, id);
    assert.equal(icon.component, lucide[exportName], id);
  }
  assert.deepEqual(Object.fromEntries(groups), {
    product: 10, nav: 23, sales: 16, comm: 15, system: 12, action: 29, status: 20,
  });
});

test("the four product mappings and generic fallback stay stable", () => {
  assert.deepEqual([
    AIPIFY_PRODUCT_ICONS["product.kompis_web"].glyph,
    AIPIFY_PRODUCT_ICONS["product.kompis_business"].glyph,
    AIPIFY_PRODUCT_ICONS["product.sales_partner"].glyph,
    AIPIFY_PRODUCT_ICONS["product.design_pack"].glyph,
  ], ["messages-square", "building-2", "chart-no-axes-combined", "palette"]);
  assert.equal(resolveAipifyProductIcon("product.sales_partner").glyph, "chart-no-axes-combined");
  for (const id of [undefined, null, "product.future", "constructor", "__proto__"]) {
    assert.equal(resolveAipifyProductIcon(id).glyph, "package");
  }
});

test("icons, tiles and status graphics render with predictable accessibility", () => {
  const decorative = renderToStaticMarkup(<AipifyIconTile icon={AIPIFY_PRODUCT_ICONS["product.kompis_web"]} size={32} />);
  assert.match(decorative, /width="32".*aria-hidden="true"/);
  const informative = renderToStaticMarkup(<AipifyIcon icon={AIPIFY_STATUS_ICONS["status.loading"]} label="Laster" />);
  assert.match(informative, /aria-label="Laster" role="img"/);
  assert.doesNotMatch(informative, /aria-hidden/);
  assert.match(informative, /motion-safe:animate-spin/);
  assert.equal(AIPIFY_STATUS_ICONS["status.unknown"].tone, "neutral");
  assert.equal(AIPIFY_STATUS_ICONS["status.blocked"].tone, "danger");
});
