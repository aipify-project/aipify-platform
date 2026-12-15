# Commerce integration brand assets (Sales Partner Tracking / Integration Center)

Local, non-hotlinked marks for APP Settings → Tracking (Commerce Integration Center).
Equal logo arena via `object-fit: contain` in `IntegrationProviderLogo` / `MerchantIntegrationCard` (≈220×56).
Canonical metadata: `lib/commerce-integration-center/registry.ts` (15 providers).
Shared UI: `components/app/sales-partner-commercial/IntegrationProviderLogo.tsx`.

| File | Brand | Status | Notes |
|------|-------|--------|-------|
| `shopify-mark.svg` | Shopify | **TEMPORARY_FALLBACK** | Local presentation mark. Official kit requires written authorization ([Shopify brand assets](https://www.shopify.com/brand-assets)). |
| `woocommerce-mark.svg` | WooCommerce | **TEMPORARY_FALLBACK** | Local presentation mark. Logos require Automattic trademark license ([guidelines](https://woocommerce.com/trademark-guidelines/)). |
| `bigcommerce-mark.svg` | BigCommerce | **TEMPORARY_FALLBACK** | Local presentation mark — official kit pending clearance. |
| `adobe-commerce-mark.svg` | Adobe Commerce | **TEMPORARY_FALLBACK** | Local presentation mark — official kit pending clearance. |
| `wix-mark.svg` | Wix | **TEMPORARY_FALLBACK** | Local presentation mark — official kit pending clearance. |
| `squarespace-mark.svg` | Squarespace | **TEMPORARY_FALLBACK** | Local presentation mark — official kit pending clearance. |
| `stripe-mark.svg` | Stripe | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `paypal-mark.svg` | PayPal | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `vipps-mobilepay-mark.svg` | Vipps MobilePay | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `klarna-mark.svg` | Klarna | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `square-mark.svg` | Square | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `mollie-mark.svg` | Mollie | **TEMPORARY_FALLBACK** | Local presentation mark — payment adapter dormant. |
| `wordpress-mark.png` | WordPress | **OFFICIAL_INSTALLED** | From [wordpress.org/about/logos](https://wordpress.org/about/logos/) — identify WordPress only; do not imply endorsement. |
| `other-store-mark.svg` | Universal Tracking | **AIPIFY_ICON** | Aipify purple cart — not a third-party trademark. |
| *(none)* | API / Webhooks | **AIPIFY_ICON** | Lucide webhook in Companion Purple. |

## Rules

- Do not hotlink brand CDNs.
- Do not stretch or pixelate — use `object-contain` and fixed logo arena height.
- Preserve aspect ratio; center in the card header.
- Accessible fallback: Lucide category icon in Companion Purple when `src` is null or status is `AIPIFY_ICON`.
- Shopify / WooCommerce / other third-party marks remain TEMPORARY_FALLBACK until owner supplies authorized brand-kit files or documented trademark clearance.
- Do not claim unavailable payment adapters as operational.
