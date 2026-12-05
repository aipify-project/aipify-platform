# Commerce integration brand assets (Sales Partner Tracking / Integration Center)

Local, non-hotlinked marks for APP Settings → Tracking (Commerce Integration Center V1).
Equal logo arena via `object-fit: contain` in `MerchantIntegrationCard` (≈220×56).
Providers without an authorized brand kit use Lucide category icons (`CATEGORY_ICON`) — never fake logos.
Registry: `lib/commerce-integration-center/registry.ts` (15 providers).

| File | Brand | Status | Source | Terms |
|------|-------|--------|--------|-------|
| `shopify-mark.svg` | Shopify | **TEMPORARY FALLBACK** | Local presentation mark (not official brand kit) | [Shopify brand assets](https://www.shopify.com/brand-assets) + [trademarks](https://www.shopify.com/legal/trademarks): use requires **express written authorization**. Official assets not installed until Aipify holds that authorization. |
| `woocommerce-mark.svg` | WooCommerce | **TEMPORARY FALLBACK** | Local presentation wordmark (not official brand kit) | [Woo trademark guidelines](https://woocommerce.com/trademark-guidelines/): logos may **not** be used for any purpose without a trademark license. Official assets not installed until licensed. |
| `wordpress-mark.png` | WordPress | **OFFICIAL** | [wordpress.org/about/logos](https://wordpress.org/about/logos/) → `WordPress-logotype-standard.png` via `https://s.w.org/style/images/about/WordPress-logotype-standard.png` (fetched 2026-11-30; resized locally with `sips -Z 560`) | Use per [WordPress Trademark Policy](https://wordpress.org/about/logos/) — identify WordPress only; do not imply endorsement. |
| `wordpress-wmark.png` | WordPress W Mark | **OFFICIAL** (auxiliary) | Same logos page → `WordPress-logotype-wmark.png` | Same trademark policy. |
| `other-store-mark.svg` | Other store | Aipify purple cart | Local Aipify icon — not a third-party trademark | Aipify internal |

**Legacy:** `wordpress-mark.svg` remains as unused presentation fallback; runtime points at `wordpress-mark.png`.

## Rules

- Do not hotlink brand CDNs.
- Do not crop logos from owner design PNGs (visual references only).
- Do not use Simple Icons or other redrawn marks as “official brand kit”.
- Present only inside Aipify card containers; WordPress tracking ≠ payment verification.
- Shopify / WooCommerce: keep temporary fallback until owner supplies authorized brand-kit files or written trademark clearance is documented.

## ASSET_GAP blockers (exact)

1. **Shopify** — official kit gated on written authorization (`shopify.com/brand-assets`). Cannot ship official SVG/PNG without that clearance.
2. **WooCommerce** — Automattic guidelines: logos not permitted without trademark license (`woocommerce.com/trademark-guidelines`). Cannot ship official logo without license.
3. **WordPress** — closed for standard logotype (official PNG installed locally).
4. **BigCommerce** — no authorized brand kit installed. Registry uses CATEGORY_ICON until owner supplies official brand-kit files or documented trademark clearance.
5. **Adobe Commerce (Magento)** — no authorized Adobe / Magento brand kit installed. CATEGORY_ICON until official assets + clearance.
6. **Wix** — no authorized Wix brand kit installed. CATEGORY_ICON until official assets + clearance.
7. **Squarespace** — no authorized Squarespace brand kit installed. CATEGORY_ICON until official assets + clearance.
