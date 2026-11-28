# Product media upload Production YES packet (Master V9)

**Status:** APPROVAL_READY · **NOT activated**

| | |
| --- | --- |
| Bucket | `csp-product-media` (private · 2 MiB · PNG/JPEG/WebP) — present Production + Staging |
| Gate | `PRODUCT_MEDIA_UPLOAD_ACTIVATION` — Production closed in code |
| Synthetic QA path | `products/synthetic_media_qa_v1/{logo\|hero}/{uuid}.{png\|jpg\|webp}` |
| Staging E2E | BLOCKED — missing authorized session / synthetic product / staging activation env |

### Copy-paste YES (future)

> Production media upload YES: activate Production-scoped media upload only after Staging synthetic_media_qa_v1 authorized E2E; keep marketing-materials bucket untouched; no product price/publish flag changes.
