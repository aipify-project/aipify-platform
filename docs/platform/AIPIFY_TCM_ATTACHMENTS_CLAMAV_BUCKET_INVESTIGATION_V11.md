# TCM attachments — ClamAV + private bucket investigation (V11)

**Not applied.** No scanner, bucket, secret, or upload gate. Candidate SQL SHA256 `65bacde976f28869231760a63c189dc48751a665b6cbbd67b52a260b818acb58` stays unused.

## Existing object plane

| Bucket | Env | Public | Reuse for TCM |
|---|---|---|---|
| `csp-product-media` | Staging + Production | no | **No** — CSP plane |
| `marketing-materials` | Staging + Production | no | **No** — seller marketing |
| `companion-attachments` | Production | no | **No** — companion |

Recommended **new** bucket id: `tcm-message-attachments` (private, tenant prefix `{tenant_id}/{program_id}/…`, quarantine prefix `quarantine/`).

## Why ClamAV private worker (not GuardDuty / R2)

- Core objects live in **Supabase Storage**, not AWS S3 or Cloudflare R2.
- GuardDuty Malware Protection requires S3 in an AWS account that is not wired here.
- R2 still needs a separate AV engine.
- ClamAV can scan bytes pulled from a private bucket without a new SaaS, **if** dedicated compute exists.

## Compute (not present)

This repo has **no** Fly/Railway/Docker worker for ClamAV. Vercel serverless cannot host ClamAV (signature DB size, process lifetime, memory).

A real worker would be a **new** always-on service (separate YES):

- Image: official `clamav/clamav` + thin Node/Go scanner that receives `{bucket, path, tenant_id}` from Core, never from the browser
- Isolation: no shared filesystem with APP; no access to CSP/companion buckets
- Fail-closed: missing worker / timeout / `scan_unavailable` → no signed GET
- Quarantine: infected stays under `quarantine/` with no public policy
- Magic bytes + allow-list MIME before scan (already in `lib/communication/secure-attachments.ts`)
- Size limit / signed GET TTL / retention: **10 MiB / 60s / 90 days are proposals, not policy**

## Cost (indicative, not a purchase)

| Item | Order of magnitude |
|---|---|
| Small dedicated VM or container (2 GB RAM) | ~USD 15–40 / month |
| ClamAV signature updates | included in image; outbound HTTPS |
| Supabase Storage (private, low volume, 90-day TTL) | existing project storage bill |
| GuardDuty-for-S3 alternative | extra AWS account + S3 replication — higher, not in Core |

## Upload gate

`COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED` remains **false** until a named YES covers: bucket create, ClamAV worker deploy, fail-closed scan proof, CLEAN-only signed GET, tenant RLS/path scope, retention job.

Rollback: leave upload false; do not DROP history.
