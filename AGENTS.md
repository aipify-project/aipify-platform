<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Permanent Connected Functional Production LIVE rule (mandatory)

**Owner decision: Svein 19.12.2026.** Every delivered flow must be connected, functional, Production LIVE, and real E2E. Completion is IMPLEMENT → CONNECT TO CANONICAL CORE → INTEGRATE ALL CONSUMERS → REAL PERSISTENCE AND RIGHTS → MERGE → ACTIVATE → PRODUCTION LIVE → ACTUAL CUSTOMER JOURNEY. Ordinary approved code/design auto-merges after required CI and deploys to both Production Vercel projects. GREEN requires the real Production journey. This is not an owner YES for protected SQL/RLS/grants, Auth-policy, secrets, Stripe/finance, protected writes, real mail, or real payments.

Cursor rule: [.cursor/rules/aipify-connected-functional-production-live.mdc](./.cursor/rules/aipify-connected-functional-production-live.mdc) (`alwaysApply: true`)

---

## Permanent Cursor Cost Control V2 (mandatory)

Replaces prior cost instructions.

```
ON_DEMAND_USAGE_ALLOWED=true
EXPENSIVE_MODEL_SELECTION_ALLOWED=false
SUBAGENTS_ALLOWED=false
BACKGROUND_AGENTS_ALLOWED=false
MAX_MODE_ALLOWED=false
```

Ultra quota is exhausted. On-Demand is approved for ordinary development. Prefer AUTO and the most cost-effective models. Do not manually select Grok Build or escalate to expensive models without owner approval. No subagents, Explore Agents, Background Agents, or Max Mode. Reuse prior RESULT/tests; avoid whole-codebase reads, repeated audits, and unnecessary Vercel rechecks. Keep mandatory security and quality gates.

Cursor rule: [.cursor/rules/cursor-cost-control-v2.mdc](./.cursor/rules/cursor-cost-control-v2.mdc)

Keep **`AIPIFY_USE_TURBOPACK=1` / TURBOPACK=1**. Do not flip to webpack to clear compile failures — isolate server/client import graphs instead. Reuse sealed shared build-health RESULT (`docs/platform/AIPIFY_SHARED_BUILD_HEALTH_ROOT_CAUSE_RESULT.text`); do not reopen a parallel shared build investigation when that evidence already applies. Server/client boundary detail: [.cursor/rules/architecture-review.mdc](./.cursor/rules/architecture-review.mdc).

---

## Permanent LIVE delivery rule (owner 19.12.2026)

Everything built must be connected, functionally working, and LIVE in Production. Local-only, Preview-only, “coming soon”, or “not activated” is not delivery.

IMPLEMENT → connect to Core → connect every relevant consumer → verify real function → merge → LIVE in Production → customer use.

- A task is not done because a component, route, SQL candidate, flag, local test, Preview, PR, or CI is green. Done means a working function in the correct Production, with data, storage, rights, distribution, buttons, confirmations, and next steps connected.
- Do not ship “coming soon” / “not activated” for finished promised functions, empty handlers, mock data, blind fallbacks, dead links, false-success buttons, or local functions missing server/Core/consumer integration. If a promised function still has a technical activation lock, finish the real dependency; do not only change the copy or hide the problem.
- Do not show unfinished or unlicensed capabilities as active when license, role, approval, course, terms, or payment is actually missing. Tell the customer the concrete next step. Never bypass security gates to satisfy this rule.
- Release ordinary changes when required CI is green. Both Production Vercel projects (`aipify-platform` and `aipify-platform-iz5z`) must be Ready on the intended main commit and live aliases `app.aipify.ai` and `aipify.ai`.
- Protected SQL/RLS/grants, sensitive flags, env/secrets, Stripe/finance writes, Auth-policy, protected data/role mutations, real email sends, and binding Production publish still require exact owner YES. This rule is not YES for those actions.
- Speak to the customer. Keep icon, layout, and copy standards.

Canonical always-applied references: [.cursor/rules/enterprise-polish.mdc](./.cursor/rules/enterprise-polish.mdc) · [.cursor/rules/aipify-global-design-standard.mdc](./.cursor/rules/aipify-global-design-standard.mdc)

---

## Permanent Aipify Global Design Standard (mandatory)

**Owner decision: 04.12.2026.** Consolidates Light Enterprise, Enterprise Design & Communication, and the Global Design System contract. All future APP / customer-facing UI work must follow this standard automatically. Design control is part of ordinary acceptance before a task is declared done.

Mandatory highlights: APP content width **1560px** (`AppLayoutClasses`); shared global semantic icon registry; shared menus/navigation; approved colors; **purple** active sidebar; **green** selected outlines; purple icon wells where appropriate; status = icon + text (not isolated dots); compact CTAs; shared cards/KPI/tables/charts; counts **0**; money **0,00** + currency; percents **0,00 %**; no numeric dash placeholders; explicit localized unverified state; no fabricated values; dynamic language register; responsive desktop/mobile; no text overflow; no developer/agent/YES-token copy in operational UI; professional localized errors; **no** competing local design standards.

Implement via reusable components and shared formatters — not repeated local special-cases. Do **not** start wholesale redesigns; fix deviations when the panel is already in scope.

Public website (owner 18.12.2026): keep approved public design; legal pages use a readable column, not the APP 1560 shell; customer copy uses Aipify / Kompis-Buddy / Sales Partner / Aipifys selgerprogram; catalog data is dynamic; missing price is unavailable; closed checkout is honest; no Growth Partners or developer labels on public commercial surfaces; legal drafts stay drafts until owner/legal approval; remaining locales must be complete translations.

Cursor rule: [.cursor/rules/aipify-global-design-standard.mdc](./.cursor/rules/aipify-global-design-standard.mdc) (`alwaysApply: true`)

Related: [AIPIFY_DESIGN_STANDARD_V1_LIGHT_ENTERPRISE.md](./AIPIFY_DESIGN_STANDARD_V1_LIGHT_ENTERPRISE.md) · [ENTERPRISE_DESIGN_COMMUNICATION_STANDARD.md](./ENTERPRISE_DESIGN_COMMUNICATION_STANDARD.md) · [docs/design/AIPIFY_GLOBAL_DESIGN_SYSTEM_CONTRACT_V1.md](./docs/design/AIPIFY_GLOBAL_DESIGN_SYSTEM_CONTRACT_V1.md) · [.cursor/rules/aipify-global-design-system.mdc](./.cursor/rules/aipify-global-design-system.mdc)

Merchant / Sales Partner surfaces reuse that same standard. Interaction addendum (APP 1560, green add, no native dialogs, amber capacity alerts): [.cursor/rules/aipify-merchant-surface-design-addendum.mdc](./.cursor/rules/aipify-merchant-surface-design-addendum.mdc)

---

## Permanent no-hardcode identities and product data (mandatory)

Every job uses live authorized sources for company, person, product, price, commission, license, and identity values. Do not copy screenshot or fixture names into code, migrations, seeds, i18n, templates, prompts, or Production data. Template variables must render before send.

This extends the Core no-customer-names rule to all jobs: [.cursor/rules/aipify-no-hardcode-identities-and-product-data.mdc](./.cursor/rules/aipify-no-hardcode-identities-and-product-data.mdc) · [.cursor/rules/aipify-core-no-customer-names.mdc](./.cursor/rules/aipify-core-no-customer-names.mdc)

---

## Permanent protected SQL approval documentation (mandatory)

Every protected SQL owner approval request must include artifacts that are **already committed and pushed**:

1. SQL candidate file(s)
2. Exact **SHA256** per file
3. **RESULT**
4. **YES PACK**
5. **Rollback / recovery** candidate
6. Exact **GitHub commit SHA** and **direct file links**

No local-only approval artifacts. No unnecessary documentation roundtrips. Cost Control V2 still applies.

Cursor rule: [.cursor/rules/aipify-protected-sql-approval-documentation.mdc](./.cursor/rules/aipify-protected-sql-approval-documentation.mdc) (`alwaysApply: true`)

---

## APP localization release gate

Follow [APP localization release policy](./docs/AIPIFY_APP_I18N_RELEASE_BASELINE.md) for new and redesigned APP surfaces. Before release, verify fresh origin/main, run the APP baseline gate, validate the complete affected scope, and record the strict global result.

## Website Kompis Public Chain — FROZEN (mandatory)

The public Website Kompis visitor chain is an **owner-accepted frozen Core contract**.

- Contract: [docs/integrations/website-kompis-public-chain-frozen-contract.md](./docs/integrations/website-kompis-public-chain-frozen-contract.md)
- Manifest (protected paths + SHA256): [docs/integrations/website-kompis-public-chain-frozen-manifest.json](./docs/integrations/website-kompis-public-chain-frozen-manifest.json)
- Cursor rule: [.cursor/rules/website-kompis-public-chain-frozen.mdc](./.cursor/rules/website-kompis-public-chain-frozen.mdc)

**Rule:** Aipify Website Kompis Public Chain is frozen at the documented baseline. No coding agent may change, refactor, move, reformat, or “clean up” the protected runtime files or their contracts without explicit owner approval that names **Website Kompis Public Chain** and the concrete goal. A new task must preserve existing acceptance tests, document affected chain links, and stop before SQL, secrets, config, ingest, or Production data without separate approval. Shared-file work must narrow the diff or stop.

Baseline: PR #146 · `4b7fd0b8` · `dpl_EdcvpRZ5wqstwhjRgBcVr5eiRdUG` on `aipify.ai`.

## Aipify Group AS — company foundation (mandatory first)

Read **[AIPIFY_GROUP_AS_COMPANY_FOUNDATION_DIRECTIVE.md](./AIPIFY_GROUP_AS_COMPANY_FOUNDATION_DIRECTIVE.md)** first. **Aipify Group AS** is the parent company (Norway · *From Norway. For the world.*) — not merely a project name. All development, documentation, legal copy, investor material, and platform communications must reflect this identity.

## Aipify core foundation — mandatory before every capability

Read **[CORE_FOUNDATION.md](./CORE_FOUNDATION.md)** next. This is the non-negotiable product foundation (identity, mission, human control, privacy, presence, actions, core package). Then read **[OPERATING_PRINCIPLES.md](./OPERATING_PRINCIPLES.md)** for agent governance and skills checklist. Read **[ENTERPRISE_DESIGN_COMMUNICATION_STANDARD.md](./ENTERPRISE_DESIGN_COMMUNICATION_STANDARD.md)** before UX, copy, onboarding, dashboards, Companion UI, marketing strings, pricing copy, or Knowledge Center content. For product architecture framing, read **[ABOS_FOUNDATION.md](./ABOS_FOUNDATION.md)** and **[ABOS_BRAND_TERMINOLOGY_STANDARD.md](./ABOS_BRAND_TERMINOLOGY_STANDARD.md)** — use **Aipify Business Operating System (ABOS)** in all generated docs unless a specific module name is required.

New capabilities must never bypass company foundation, core principles, plan limits, tenant isolation, approval policy, or layer separation.

**Master Structure Blueprint (Phase 500):** Read **[AIPIFY_MASTER_STRUCTURE_BLUEPRINT.md](./AIPIFY_MASTER_STRUCTURE_BLUEPRINT.md)** before any feature, route, Business Pack, or permission work. Five layers: SUPER ADMIN → PLATFORM → APP / PARTNERS → EMPLOYEES. Code registry: `lib/core/master-structure/`. **If placement is unclear, pause before implementation.**

**Governance order:** Company Foundation Directive → Core Foundation → Operating Principles → Enterprise Design & Communication Standard → **Master Structure Blueprint (Phase 500)** → Architecture → Implementation → Skills.

Before any new capability, answer [CORE_FOUNDATION.md §18](./CORE_FOUNDATION.md#18-future-development-rule): identity, human control, privacy, layer, core vs modular. If unclear, **pause**.

For **skills**, read **[SKILL_ENGINE.md](./SKILL_ENGINE.md)**. Register every capability in `lib/core/skills/registry.ts`. Follow [CORE_FOUNDATION.md §21](./CORE_FOUNDATION.md#21-skill-placement-rules) for layer placement. No skill before registry entry and placement approval.

For **installation and onboarding**, read **[INSTALL_ENGINE.md](./INSTALL_ENGINE.md)**. Shared constants live in `lib/install/`; embedded runtime in `lib/embed/` and `app/api/install/`. Extend the existing wizard (`lib/platform/installation-engine.ts`) — do not replace without migration plan.

For **safe updates and version deployment**, read **[UPDATE_ENGINE.md](./UPDATE_ENGINE.md)**. Constants in `lib/update/`; platform rollout at `app/platform/updates/`; embedded reporting at `app/api/install/version`. Database migrations require explicit approval — updates must never silently alter customer data.

**Before shipping a phase with new tables/RPCs**, apply its SQL migration to Supabase Core first:

1. `npm run supabase:sql` — list pending migrations
2. `npm run supabase:sql:apply -- --from <version>` — apply pending from a version
3. `npm run supabase:sql:apply -- --file supabase/migrations/<file>.sql` — apply one file

Uses the Supabase Management API (`scripts/supabase-apply-sql.mjs`) with token from `npx supabase login` or `SUPABASE_ACCESS_TOKEN`. Prefer this over `supabase db push` when CLI history drift blocks push.

For **trust, privacy, and data ownership**, read **[TRUST_ARCHITECTURE.md](./TRUST_ARCHITECTURE.md)**. Rules in `lib/trust/`; customer Security Dashboard at Settings → Security; installation validation in `lib/embed/validation.ts`. Customer owns data — store metadata, not operational records, unless explicitly approved.

For **licensing and ownership transparency**, read **[LICENSE_CENTER.md](./LICENSE_CENTER.md)**. Constants in `lib/license/`; sidebar panel + Trust Center at `/app/license`; 3-day payment grace period before service pause.

For **anonymised impact metrics and marketing proof**, read **[IMPACT_METRICS.md](./IMPACT_METRICS.md)**. Constants in `lib/impact/`; global dashboard at `/platform/impact`; install reporting at `/api/install/metric-event`; minimum 5 tenants for public marketing statements.

For **the Skill Operating System**, read **[SKILLOS.md](./SKILLOS.md)**. Constants in `lib/skillos/`; platform governance at `/platform/skills`; customer workspace at `/app/skills`; install health at `/api/install/skill-health`. Register every capability in `lib/core/skills/registry.ts` first.

For **architecture review and stabilization**, read **[ARCHITECTURE_REVIEW.md](./ARCHITECTURE_REVIEW.md)** (Phase 23). Canonical customer routes are `/app/*`; `/dashboard/*` is legacy. Do not expand Platform Admin with customer daily workflows.

For **modern install experience and license engine**, read **[MODERN_INSTALL_EXPERIENCE.md](./MODERN_INSTALL_EXPERIENCE.md)**. Constants in `lib/install/experience.ts`; customer assistant at `/app/install`; developer settings at `/app/settings/developer`; token-free flow via `POST /api/install/begin`. Standard users never see install tokens.

For **desktop presence and notification architecture**, read **[DESKTOP_PRESENCE_FOUNDATION.md](./DESKTOP_PRESENCE_FOUNDATION.md)**. Constants in `lib/presence/notifications.ts`; desktop-ready APIs at `/api/presence/*`. Native desktop apps are not built in this phase.

For **Command Center and Notification Engine**, read **[COMMAND_CENTER.md](./COMMAND_CENTER.md)**. Constants in `lib/notification/`; unified UI at `/app/command-center`; bundle via `GET /api/presence/command-center`. All clients consume one Aipify Core — never duplicate business logic.

For **Desktop Command Center (Tauri)**, read **[DESKTOP_COMMAND_CENTER.md](./DESKTOP_COMMAND_CENTER.md)**. Desktop client at `apps/command-center/`; pairing at `/app/command-center/connect`; APIs at `/api/desktop/*`. Session tokens only — never store installation secrets on the desktop client.

For **Customer App 1.0**, read **[CUSTOMER_APP.md](./CUSTOMER_APP.md)**. Canonical routes at `/app/*`; centers for home, executive, presence, recommendations, approvals, skills, installations, domains, team, license, security, settings. Business logic in Core RPCs — UI panels are thin clients. Never mix Platform Admin into Customer App.

For **Trust & Action Engine**, read **[TRUST_ACTION_ENGINE.md](./TRUST_ACTION_ENGINE.md)**. Constants in `lib/trust-action/`; customer Approval Center at `/app/approvals`; APIs at `/api/actions/*`; platform governance at `/platform/trust`. Level 4 (critical) actions are prohibited for AI. Every action requires explanation and audit.

For **Personal Assistant Memory Engine (PAME)**, read **[ASSISTANT_MEMORY_ENGINE.md](./ASSISTANT_MEMORY_ENGINE.md)** and **[HUMAN_MEMORY_INTENT_DATASET.md](./HUMAN_MEMORY_INTENT_DATASET.md)**. Intent patterns in `lib/assistant-memory/memory-intent-dataset.ts`; natural conversation at `/app/assistant`; memory dashboard at `/app/assistant/memory`; APIs at `/api/assistant/*`. Teach understanding, not commands. Metadata only — never store raw chat.

For **Life Operating System (LifeOS)**, read **[LIFE_OPERATING_SYSTEM.md](./LIFE_OPERATING_SYSTEM.md)**. Constants in `lib/life-os/`; life dashboard at `/app/assistant/life`; APIs at `/api/assistant/life/*`. Daily briefings, priorities, conflict detection, checklists. Builds on PAME — suggestions only, user always decides.

For **Relationship & Social Intelligence (RSI)**, read **[RELATIONSHIP_SOCIAL_INTELLIGENCE.md](./RELATIONSHIP_SOCIAL_INTELLIGENCE.md)**. Constants in `lib/relationship-intelligence/`; dashboard at `/app/assistant/relationships`; APIs at `/api/assistant/relationships/*`. Never impersonate user or send automated messages. Conversation notes require explicit approval.

For **Identity Engine (AIE)**, read **[IDENTITY_ENGINE.md](./IDENTITY_ENGINE.md)**. Constants in `lib/identity-engine/`; dashboard at `/app/assistant/identity`; APIs at `/api/assistant/identity`. Per-user communication style; observations require approval; `adaptReplyToIdentity()` on assistant replies.

For **Context Engine & Universal Calendar Layer (ACE + UCL)**, read **[CONTEXT_ENGINE.md](./CONTEXT_ENGINE.md)**. Constants in `lib/context-engine/`; dashboards at `/app/assistant/context` and `/app/assistant/calendars`; APIs at `/api/assistant/context` and `/api/assistant/calendars`. Orchestrates calendars — never replaces them; natural language scheduling via `detectSchedulingIntent()` with user confirmation.

For **Goals & Dreams Engine (GDE)**, read **[GOALS_DREAMS_ENGINE.md](./GOALS_DREAMS_ENGINE.md)**. Constants in `lib/goals-dreams-engine/`; dashboard at `/app/assistant/goals`; APIs at `/api/assistant/goals`. Supports aspirations with milestones and accountability — never guilt; natural language via `detectGoalIntent()` with user confirmation.

For **Time & Attention Guardian (TAG)**, read **[ATTENTION_GUARDIAN.md](./ATTENTION_GUARDIAN.md)**. Constants in `lib/attention-guardian/`; dashboard at `/app/assistant/attention`; APIs at `/api/assistant/attention`. Protects focus and attention — never pressure; natural language via `detectFocusIntent()` with user confirmation; syncs Context Engine focus mode.

For **Decision Support Engine (DSE)**, read **[DECISION_SUPPORT_ENGINE.md](./DECISION_SUPPORT_ENGINE.md)**. Constants in `lib/decision-support-engine/`; dashboard at `/app/assistant/decisions`; APIs at `/api/assistant/decisions`. Business-first guidance with explainability — never dictates outcomes; natural language via `detectDecisionIntent()`; integrates Trust Actions, goals, calendar, and tasks.

For **Business DNA Engine (BDE)**, read **[BUSINESS_DNA_ENGINE.md](./BUSINESS_DNA_ENGINE.md)**. Constants in `lib/business-dna-engine/`; Knowledge Approval Center at `/app/settings/business-dna`; APIs at `/api/business-dna/*` and `/api/support/email/*`. Tenant-specific products, templates, tone, escalation; email template priority chain; human review default; integrates Install Engine, Learning Engine, and Trust & Action.

For **Autonomous Support Operations (ASO)**, read **[AUTONOMOUS_SUPPORT_OPERATIONS.md](./AUTONOMOUS_SUPPORT_OPERATIONS.md)**. Constants in `lib/autonomous-support-operations/`; Admin Control Center at `/app/settings/support-operations`; APIs at `/api/support-operations/*` and `/api/support/triage`. Autonomy levels 0–3, triage engine, confidence scoring, knowledge gaps; integrates Business DNA and Trust & Action; escalates uncertainty.

For **Employee Knowledge Engine (EKE)**, read **[EMPLOYEE_KNOWLEDGE_ENGINE.md](./EMPLOYEE_KNOWLEDGE_ENGINE.md)**. Constants in `lib/employee-knowledge-engine/`; Internal Knowledge Dashboard at `/app/settings/employee-knowledge`; APIs at `/api/employee-knowledge/*`. Approved ingestion only, role-based permissions, employee Q&A, step-by-step guidance, onboarding paths, knowledge gaps, health score; integrates Business DNA; natural language via `detectEmployeeKnowledgeIntent()`.

For **Commercial Packages & Modular Architecture**, read **[COMMERCIAL_PACKAGES.md](./COMMERCIAL_PACKAGES.md)**. Constants in `lib/commercial-packages/`; Billing at `/app/settings/billing`; Module Management at `/app/settings/modules`; APIs at `/api/commercial-packages/*`. Starter through Enterprise packages, tenant module licensing, usage tracking, feature flags, upgrade recommendations; integrates License Center and existing `plans`/`subscriptions`.

For **Autonomous Execution Framework (AEF)**, read **[AUTONOMOUS_EXECUTION_FRAMEWORK.md](./AUTONOMOUS_EXECUTION_FRAMEWORK.md)**. Constants in `lib/aipify/execution/`; Action Center at `/app/action-center`; APIs at `/api/aipify/*`. Execution levels observer→autonomous; package-gated to Business and Enterprise; safety checker blocks forbidden actions; mock adapters for email, support, tasks, FAQ, notifications; full audit via `aipify_action_logs`.

For **Internal Language Model (ILM)**, read **[INTERNAL_LANGUAGE_MODEL.md](./INTERNAL_LANGUAGE_MODEL.md)**. ILM corpus in `aipify-core/knowledge/internal-language-model/`; `lib/internal-language-model/`; command, natural language, proactive guidance, and reminder follow-up detection; `getProactiveGuidance()` and `getReminderFollowupLanguage()` for system-triggered scenarios; never imply Aipify replaces employees. **Brand identity:** [BRAND_IDENTITY_PERSONHOOD_STANDARD.md](./BRAND_IDENTITY_PERSONHOOD_STANDARD.md) — `detectBrandAddressIntent()`, `getBrandAddressResponse()`, `adaptReplyToBrandIdentity()`; Aipify-first self-reference in assistant replies and customer-facing copy. **Companion Golden Rule:** [AIPIFY_COMPANION_GOLDEN_RULE.md](./AIPIFY_COMPANION_GOLDEN_RULE.md) — never stop at information; `formatCompanionInsight()`, `validateCompanionInsight()`, `detectInformationOnlyPattern()`; applies to all Companion modules and Business Packs.

## Aipify architecture — mandatory before every feature

Read **[ARCHITECTURE.md](./ARCHITECTURE.md)**. Read **[AIPIFY_MASTER_STRUCTURE_BLUEPRINT.md](./AIPIFY_MASTER_STRUCTURE_BLUEPRINT.md)** (Phase 500) for the permanent five-layer model. **Before implementing any new feature**, explicitly answer these four questions. If any cannot be answered, **stop and ask** — do not write code until the architecture decision is made.

**Never** place new functionality into existing folders simply because they already exist (e.g. do not add customer product features under `app/platform/` or `app/dashboard/` when they belong in `app/app/`).

### 1. Which layer?

- [ ] Super Admin (`/super/*`)
- [ ] Platform Admin (`/platform/*`)
- [ ] Customer App / APP (`/app/*`)
- [ ] Employees (role-scoped inside APP)
- [ ] Partners (`/partners/*`)
- [ ] Embedded / Install (APP-owned: `/api/install`, `/api/embed`)

See `lib/core/master-structure/` and `validateFeaturePlacement()`.

### 2. Who is the user?

- [ ] Aipify Internal Staff
- [ ] Customer Owner
- [ ] Customer Team Member
- [ ] Embedded End User

### 3. What isolation level?

- [ ] Global
- [ ] Tenant
- [ ] Installation

### 4. Where should the code live?

| Layer | Paths (this repo uses `app/`, not `src/app/`) |
|-------|-----------------------------------------------|
| Platform | `app/platform/`, `components/platform/`, `lib/platform/` |
| Customer | `app/app/`, `components/app/`, `lib/app/` |
| Embedded | `app/api/install/`, `app/api/embed/`, `components/embed/`, `lib/install/`, `lib/embed/` |
| Shared | `lib/core/`, `components/shared/`, `components/ui/` |

Architecture decisions come **before** implementation decisions.
