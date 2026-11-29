# Support notify — recipient identity map V8 (no schema change)

**Read-only mapping.** Do not alter schema in this job.

## Current Production ticket fields (relevant)

`app_portal_support_requests`: `company_id`, `partner_id`, `guest_contact_id` — **no** `customer_id`.

## Presence tenant contract

`presence_notifications.tenant_id` → `customers.id` (FK). Not `companies.id`. Distinct from Agent 4 `platform_live_presence_heartbeats`.

## V3 resolution (LIVE Staging / pending Production)

| Condition | Action |
|---|---|
| `companies.is_platform` | Skip `platform_company` |
| Exactly **1** `customers` row for `company_id` | Notify that `customers.id` |
| 0 customers | Skip `no_customer_for_company` |
| >1 customers | Skip `ambiguous_multi_customer` (never oldest) |
| Soft-fail in notify | Reply still succeeds; `notify_soft_fail` |
| Internal notes | Not sent via `platform_support_send_public_reply` (customer_visible only) |

## Production ticket expectations (read-only sample)

| Ticket class | V3 expected |
|---|---|
| Guest on platform company (e.g. SUP-1067A439) | `skip_platform` — read-only in tests |
| Non-platform APP tickets with unique customer | `notify_unique_customer` |

## Future authoritative recipient (document only)

Preferred later evolution (separate phase/YES):

1. Persist **explicit** `customer_id` (or org→customer resolution) on the ticket at intake time.
2. Notify that id only after membership/authorization check for APP readers.
3. Keep fail-closed when missing/ambiguous; never invent recipient from “oldest customer”.

Until then, V3 unique-customer-per-company is the approved contract.
