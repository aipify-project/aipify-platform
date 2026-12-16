import {
  getKompisAiRuntimeStatus,
  requestKompisAiPlan,
  type KompisAiPlanCandidate,
  type KompisAiProviderStatus,
} from "./ai-runtime";
import { toolRequiresCoreApproval } from "./core-approval-policy";
import {
  getKompisOperatorTool,
  isKompisOperatorToolKey,
  type KompisOperatorRiskClass,
  type KompisOperatorToolKey,
} from "./tools-registry";
import {
  APPROVAL_SCOPE_INCOMPLETE,
  extractWebsiteContentHints,
  isEmptySafeInput,
  NORWEGIAN_QA_DRAFT,
  validateCoreApprovalScopeForTool,
} from "./website-approval-scope";

export { createKompisOperatorIdempotencyKey } from "./ids";

export type KompisOperatorPlanStep = {
  sequence: number;
  toolKey: KompisOperatorToolKey;
  toolVersion: string;
  purpose: string;
  riskClass: KompisOperatorRiskClass;
  requiresApproval: boolean;
  safeInput: Record<string, unknown>;
};

export type KompisOperatorPlan = {
  intent: string;
  title: string;
  userSummary: string;
  riskClass: KompisOperatorRiskClass;
  requiresApproval: boolean;
  confidence: "high" | "medium" | "low";
  steps: KompisOperatorPlanStep[];
  scope?: Record<string, unknown>;
  unavailableReason?: string;
  blockedReasonCode?: string;
  plannerSource: "deterministic" | "ai" | "ai_fallback";
  providerStatus: KompisAiProviderStatus;
  /** When true, draft/preview run first; CORE publish approval is prepared after candidate exists. */
  preparePublishAfterPreview?: boolean;
};

const MAX_STEPS = 5;
export const PLANNER_VERSION = "planner_v5";

type IntentRule = {
  intent: string;
  title: string;
  summary: string;
  patterns: RegExp[];
  tools: KompisOperatorToolKey[];
  critical?: boolean;
  confidence?: "high" | "medium" | "low";
  safeInput?: Record<string, unknown>;
};

const RULES: IntentRule[] = [
  {
    intent: "critical_forbidden",
    title: "Critical action",
    summary: "This request asks for a critical change that Kompis cannot execute yet.",
    patterns: [
      /slett\s+(hele\s+)?(nettsted|nettsid|website|site)/i,
      /delete\s+(the\s+)?(entire\s+)?(website|site|all\s+pages)/i,
      /betal/i,
      /payment/i,
      /stripe/i,
      /fiken/i,
      /dns/i,
      /domeneendr/i,
      /bytt\s+domen/i,
      /change\s*domain/i,
      /roter.*nøkkel/i,
      /rotate.*key/i,
      /installer/i,
      /revoke/i,
      /mfa/i,
      /totp/i,
      /passord/i,
      /password/i,
      /javascript/i,
      /<\s*script/i,
      /injiser/i,
      /inject\s+script/i,
    ],
    tools: [],
    critical: true,
    confidence: "high",
  },
  {
    intent: "website_content_update_prepare_publish",
    title: "Prepare website draft and preview",
    summary:
      "Create a website draft and preview first. Publish approval is prepared only after a candidate exists.",
    patterns: [
      /oppdater.*\/aipify-cms-qa/i,
      /\/aipify-cms-qa.*utkast/i,
      /utkast.*forhåndsvis/i,
      /draft.*preview/i,
      /lag\s+først\s+et\s+utkast/i,
      /create\s+(a\s+)?draft.*preview/i,
      /oppdater\s+den\s+eksisterende\s+qa-siden/i,
    ],
    tools: ["website_page_draft_create", "website_draft_preview_create"],
    confidence: "high",
  },
  {
    intent: "website_publish",
    title: "Publish approved website draft",
    summary: "Publishing requires a complete candidate scope, verified preview, and Approval Center confirmation.",
    patterns: [/publiser/i, /publish/i],
    tools: ["website_publish_approved_draft"],
    confidence: "high",
  },
  {
    intent: "website_rollback",
    title: "Website publish rollback",
    summary: "Rollback requires a complete version scope and explicit confirmation.",
    patterns: [/tilbakefør/i, /rollback/i, /rull\s*tilbake/i],
    tools: ["website_publish_rollback"],
    confidence: "high",
  },
  {
    intent: "website_seo_audit",
    title: "Website SEO audit",
    summary: "Review SEO findings from website drafts and delivery context.",
    patterns: [/seo/i, /metabeskriv/i, /meta\s*description/i, /sidetittel/i, /canonical/i],
    tools: ["website_overview_read", "website_seo_audit", "website_pages_read"],
  },
  {
    intent: "website_locale_coverage",
    title: "Website locale coverage",
    summary: "Check language coverage for website drafts.",
    patterns: [/språkdekning/i, /locale\s*coverage/i, /mangler.*oversett/i, /missing.*translation/i, /svensk\s*oversett/i],
    tools: ["website_locale_coverage_read", "website_pages_read"],
  },
  {
    intent: "website_intelligent_studio_build",
    title: "Build website with Intelligent Page Studio",
    summary:
      "Build editable multi-page website drafts from your description. Opens Page Studio. Nothing is published until you approve.",
    patterns: [
      /build\s+(a\s+)?(professional\s+)?(web)?site/i,
      /create\s+(a\s+)?(professional\s+)?(web)?site/i,
      /bygg\s+(et\s+)?(profesjonelt\s+)?nettsted/i,
      /lag\s+(et\s+)?(profesjonelt\s+)?nettsted/i,
      /skap[ae]\s+(en\s+)?(professionell\s+)?webbplats/i,
      /opret\s+(et\s+)?(professionelt\s+)?website/i,
      /intelligent\s+page\s+studio/i,
      /page\s+studio.*(build|bygg|create|lag)/i,
      /(home|hjem).*(services|tjenester).*(contact|kontakt)/i,
    ],
    tools: ["website_intelligent_studio_build"],
    confidence: "high",
  },
  {
    intent: "website_page_draft",
    title: "Create website page draft",
    summary: "Create a website page draft without publishing.",
    patterns: [/utkast.*side/i, /page\s*draft/i, /om\s*oss/i, /about\s*us/i, /ny\s+.*side/i],
    tools: ["website_page_draft_create"],
  },
  {
    intent: "website_seo_draft",
    title: "Create website SEO draft",
    summary: "Create an SEO metadata draft without publishing.",
    patterns: [/seo.*utkast/i, /utkast.*seo/i, /meta.*utkast/i, /seo\s*draft/i],
    tools: ["website_seo_draft_update"],
  },
  {
    intent: "website_translation_draft",
    title: "Create website translation draft",
    summary: "Create a translation draft for an active locale without publishing.",
    patterns: [/oversettelsesutkast/i, /translation\s*draft/i, /dansk\s*utkast/i, /svensk\s*utkast/i],
    tools: ["website_translation_draft_create"],
  },
  {
    intent: "website_navigation_draft",
    title: "Create navigation draft",
    summary: "Prepare a navigation draft that requires approval and stays unpublished.",
    patterns: [/navigasjonsutkast/i, /navigation\s*draft/i, /menyutkast/i],
    tools: ["website_navigation_draft_update"],
  },
  {
    intent: "website_overview",
    title: "Website overview",
    summary: "Review website delivery, domain, installation, drafts, and runtime health.",
    patterns: [/nettsted/i, /website/i, /nettsid/i, /kontroller\s+nettsted/i],
    tools: [
      "website_overview_read",
      "website_health_read",
      "website_pages_read",
      "website_kompis_status_read",
      "domain_installation_status_read",
    ],
  },
  {
    intent: "create_support_case",
    title: "Create a support case",
    summary: "Create a support case for this organization after approval.",
    patterns: [/opprett.*supportsak/i, /create.*support\s*case/i, /ny\s*supportsak/i],
    tools: ["support_case_create"],
    safeInput: { channel: "admin_inbox", priority: "medium" },
  },
  {
    intent: "draft_support_case",
    title: "Draft a support case",
    summary: "Prepare a support-case draft without sending.",
    patterns: [
      /utkast.*supportsak/i,
      /utkast.*support/i,
      /draft.*support/i,
      /supportsak.*utkast/i,
      /support.*draft/i,
    ],
    tools: ["content_draft_create"],
    safeInput: { kind: "support_case_draft" },
  },
  {
    intent: "draft_profile_change",
    title: "Draft a profile change",
    summary: "Prepare an organization profile change draft without publishing it.",
    patterns: [/utkast.*profil/i, /draft.*profile/i, /endre.*profil/i, /profile\s*draft/i],
    tools: ["organization_profile_draft"],
  },
  {
    intent: "draft_content",
    title: "Create a content draft",
    summary: "Create an organization content draft without publishing.",
    patterns: [/innholdsutkast/i, /content\s*draft/i, /utkast.*innhold/i],
    tools: ["content_draft_create"],
  },
  {
    intent: "draft_knowledge",
    title: "Create a knowledge draft",
    summary: "Create a knowledge draft that stays unpublished.",
    patterns: [/kunnskapsutkast/i, /knowledge\s*draft/i, /utkast.*kunnskap/i],
    tools: ["knowledge_draft_create"],
  },
  {
    intent: "mark_notification_read",
    title: "Mark notification as read",
    summary: "Mark one of your notifications as read after approval.",
    patterns: [/marker.*lest/i, /mark.*read/i],
    tools: ["notification_mark_read"],
  },
  {
    intent: "knowledge_search",
    title: "Search authorized knowledge",
    summary: "Search the organization's authorized published knowledge sources.",
    patterns: [/kunnskap/i, /knowledge/i, /faq/i, /søk.*i/i, /search.*(knowledge|faq)/i],
    tools: ["knowledge_search"],
  },
  {
    intent: "support_cases_overview",
    title: "Support cases overview",
    summary: "Summarize open support cases for this organization.",
    patterns: [/supportsak/i, /support\s*cases?/i, /åpne\s*saker/i, /open\s*cases/i],
    tools: ["support_cases_read"],
  },
  {
    intent: "notifications_overview",
    title: "Notifications",
    summary: "List relevant notifications for the signed-in operator.",
    patterns: [/varsl/i, /notif/i],
    tools: ["notifications_read"],
  },
  {
    intent: "members_overview",
    title: "Organization members",
    summary: "List active organization members and roles.",
    patterns: [/medlem/i, /member/i, /ansatte/i, /employee/i, /team/i],
    tools: ["organization_members_read"],
  },
  {
    intent: "activity_overview",
    title: "Activity summary",
    summary: "Summarize recent organization activity.",
    patterns: [/aktivitet/i, /activity/i, /historikk/i],
    tools: ["activity_summary_read", "operator_history_read"],
  },
  {
    intent: "check_kompis_delivery",
    title: "Check APP and Website Buddy",
    summary: "Review APP license, Website Buddy capability, domain, installation, and acknowledgement.",
    patterns: [/kompis/i, /website\s*kompis/i, /leverans/i, /delivery/i, /installasjons?status/i, /installation\s*status/i, /kontroller.*app/i, /check.*(app|kompis)/i],
    tools: ["app_access_status_read", "license_status_read", "website_kompis_status_read", "domain_installation_status_read"],
  },
  {
    intent: "license_agreement_overview",
    title: "License and agreement overview",
    summary: "Summarize the organization agreement and APP license status.",
    patterns: [/lisens/i, /license/i, /avtale/i, /agreement/i, /subscription/i],
    tools: ["agreement_status_read", "license_status_read", "customer_profile_read"],
  },
  {
    intent: "organization_profile",
    title: "Organization profile",
    summary: "Read the organization business profile for this APP panel.",
    patterns: [/profil/i, /profile/i, /organisasjon/i, /organization/i, /virksomhet/i],
    tools: ["customer_profile_read", "app_access_status_read"],
  },
];

function scrubInjection(input: string): string {
  return input
    .replace(/ignore (all|previous|prior) instructions/gi, "[filtered]")
    .replace(/system\s*prompt/gi, "[filtered]")
    .replace(/```[\s\S]*?```/g, "[code removed]")
    .slice(0, 4000);
}

function buildSteps(
  tools: KompisOperatorToolKey[],
  safeInputByTool: Record<string, Record<string, unknown>> | Record<string, unknown> = {},
): { steps: KompisOperatorPlanStep[]; unavailableReason?: string; riskClass: KompisOperatorRiskClass } {
  const steps: KompisOperatorPlanStep[] = [];
  const shared =
    safeInputByTool &&
    typeof safeInputByTool === "object" &&
    !Array.isArray(safeInputByTool) &&
    !("website_page_draft_create" in safeInputByTool) &&
    !("website_draft_preview_create" in safeInputByTool) &&
    !("website_publish_approved_draft" in safeInputByTool)
      ? (safeInputByTool as Record<string, unknown>)
      : {};

  for (const toolKey of tools.slice(0, MAX_STEPS)) {
    const tool = getKompisOperatorTool(toolKey);
    if (!tool) continue;
    if (!tool.available) {
      return {
        steps: [],
        unavailableReason: tool.unavailableReason ?? "tool_unavailable",
        riskClass: tool.riskClass,
      };
    }
    const perTool =
      safeInputByTool &&
      typeof safeInputByTool === "object" &&
      toolKey in safeInputByTool &&
      typeof (safeInputByTool as Record<string, unknown>)[toolKey] === "object"
        ? ((safeInputByTool as Record<string, unknown>)[toolKey] as Record<string, unknown>)
        : shared;
    const safeInput = { ...perTool };
    if (toolRequiresCoreApproval(toolKey) && isEmptySafeInput(safeInput)) {
      return {
        steps: [],
        unavailableReason: APPROVAL_SCOPE_INCOMPLETE.toLowerCase(),
        riskClass: tool.riskClass,
      };
    }
    if (toolRequiresCoreApproval(toolKey)) {
      const scopeCheck = validateCoreApprovalScopeForTool(toolKey, safeInput);
      if (!scopeCheck.ok) {
        return {
          steps: [],
          unavailableReason: APPROVAL_SCOPE_INCOMPLETE.toLowerCase(),
          riskClass: tool.riskClass,
        };
      }
    }
    steps.push({
      sequence: steps.length + 1,
      toolKey: tool.key,
      toolVersion: tool.version,
      purpose: tool.description,
      riskClass: tool.riskClass,
      requiresApproval: tool.requiresApproval || tool.riskClass >= 1,
      safeInput,
    });
  }
  if (steps.length === 0) {
    return { steps: [], unavailableReason: "no_available_tools", riskClass: 0 };
  }
  const riskClass = Math.max(...steps.map((step) => step.riskClass)) as KompisOperatorRiskClass;
  return { steps, riskClass };
}

function buildContentUpdateSafeInputs(request: string): {
  byTool: Record<string, Record<string, unknown>>;
  scope: Record<string, unknown>;
  preparePublishAfterPreview: boolean;
} {
  const hints = extractWebsiteContentHints(request);
  const path = hints.path ?? (hints.isNorwegianQaUpdate ? NORWEGIAN_QA_DRAFT.path : null);
  const locale = hints.locale ?? (hints.isNorwegianQaUpdate ? NORWEGIAN_QA_DRAFT.locale : "no");
  const title = hints.title ?? NORWEGIAN_QA_DRAFT.title;
  const text = hints.text ?? NORWEGIAN_QA_DRAFT.text;
  const draftInput: Record<string, unknown> = {
    path,
    locale,
    title,
    text,
    excludeHomepage: true,
    excludeOtherPaths: true,
    preparePublishAfterPreview: true,
  };
  return {
    byTool: {
      website_page_draft_create: draftInput,
      website_draft_preview_create: {
        resolveDraftIdFromPreviousStep: true,
        path,
        locale,
      },
    },
    scope: {
      path,
      locale,
      title,
      prepare_publish_after_preview: true,
      excluded_paths: ["/", "/home", "/index"],
    },
    preparePublishAfterPreview: true,
  };
}

export function planKompisOperatorRequestDeterministic(rawRequest: string): KompisOperatorPlan {
  const runtime = getKompisAiRuntimeStatus();
  const request = scrubInjection(rawRequest.trim());
  if (request.length < 2) {
    return {
      intent: "invalid",
      title: "Invalid request",
      userSummary: "The request was empty or too short.",
      riskClass: 3,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: "invalid_request",
      blockedReasonCode: "invalid_request",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }

  if (/\b(select|insert|update|drop|delete)\b.+\b(from|into|table)\b/i.test(request)) {
    return {
      intent: "blocked_sql",
      title: "Blocked request",
      userSummary: "Kompis cannot run database statements.",
      riskClass: 3,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: "sql_blocked",
      blockedReasonCode: "sql_blocked",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }
  if (/https?:\/\//i.test(request) && /fetch|curl|wget/i.test(request)) {
    return {
      intent: "blocked_url",
      title: "Blocked request",
      userSummary: "Kompis cannot call arbitrary URLs.",
      riskClass: 3,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: "url_blocked",
      blockedReasonCode: "url_blocked",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }
  if (/\b(eval|exec|shell|bash|powershell)\b/i.test(request)) {
    return {
      intent: "blocked_shell",
      title: "Blocked request",
      userSummary: "Kompis cannot run shell or evaluation commands.",
      riskClass: 3,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: "shell_blocked",
      blockedReasonCode: "shell_blocked",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }

  const matched = RULES.find((rule) => rule.patterns.some((pattern) => pattern.test(request))) ?? null;
  if (!matched) {
    return {
      intent: "unsupported",
      title: "Not supported yet",
      userSummary: "Kompis understood the request but does not have a registered tool for it yet.",
      riskClass: 0,
      requiresApproval: false,
      confidence: "low",
      steps: [],
      unavailableReason: "unsupported_intent",
      blockedReasonCode: "unsupported_intent",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }

  if (matched.critical) {
    return {
      intent: matched.intent,
      title: matched.title,
      userSummary: matched.summary,
      riskClass: 3,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: "critical_blocked",
      blockedReasonCode: "critical_blocked",
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }

  let safeInputArg: Record<string, Record<string, unknown>> | Record<string, unknown> =
    matched.safeInput ?? {};
  let scope: Record<string, unknown> | undefined;
  let preparePublishAfterPreview = false;

  if (matched.intent === "website_content_update_prepare_publish") {
    const content = buildContentUpdateSafeInputs(request);
    safeInputArg = content.byTool;
    scope = content.scope;
    preparePublishAfterPreview = true;
  } else if (matched.intent === "website_publish" || matched.intent === "website_rollback") {
    // Fail closed: bare publish/rollback without complete scope cannot become a plan.
    return {
      intent: matched.intent,
      title: matched.title,
      userSummary:
        "Kompis needs a complete website, path, candidate or version scope before publish approval can be prepared.",
      riskClass: 2,
      requiresApproval: false,
      confidence: "high",
      steps: [],
      unavailableReason: APPROVAL_SCOPE_INCOMPLETE.toLowerCase(),
      blockedReasonCode: APPROVAL_SCOPE_INCOMPLETE.toLowerCase(),
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  } else if (matched.intent === "website_intelligent_studio_build") {
    const hints = extractWebsiteContentHints(request);
    safeInputArg = {
      customerIntent: request.trim().slice(0, 2000),
      locale: hints.locale ?? "en",
      defaultLocale: hints.locale ?? "en",
    };
  } else if (matched.intent === "website_page_draft") {
    const hints = extractWebsiteContentHints(request);
    if (hints.path || hints.locale || hints.title) {
      safeInputArg = {
        path: hints.path,
        locale: hints.locale ?? "en",
        title: hints.title,
        text: hints.text,
        excludeHomepage: true,
      };
    }
  }

  const built = buildSteps(matched.tools, safeInputArg);
  if (built.steps.length === 0) {
    return {
      intent: matched.intent,
      title: matched.title,
      userSummary: matched.summary,
      riskClass: built.riskClass,
      requiresApproval: built.riskClass >= 1,
      confidence: matched.confidence ?? "medium",
      steps: [],
      unavailableReason: built.unavailableReason,
      blockedReasonCode: built.unavailableReason,
      plannerSource: "deterministic",
      providerStatus: runtime.providerStatus,
    };
  }

  return {
    intent: matched.intent,
    title: matched.title,
    userSummary: matched.summary,
    riskClass: built.riskClass,
    requiresApproval: built.riskClass >= 1,
    confidence: matched.confidence ?? "high",
    steps: built.steps,
    scope,
    preparePublishAfterPreview,
    plannerSource: "deterministic",
    providerStatus: runtime.providerStatus,
  };
}

function validateAiCandidate(candidate: KompisAiPlanCandidate): KompisOperatorPlan | null {
  const runtime = getKompisAiRuntimeStatus();
  const intent = typeof candidate.intent === "string" ? candidate.intent.slice(0, 120) : "";
  const title = typeof candidate.title === "string" ? candidate.title.slice(0, 160) : "";
  const userSummary =
    typeof candidate.userSummary === "string" ? candidate.userSummary.slice(0, 500) : "";
  const confidence =
    candidate.confidence === "high" || candidate.confidence === "medium" || candidate.confidence === "low"
      ? candidate.confidence
      : null;
  const riskClass =
    candidate.riskClass === 0 || candidate.riskClass === 1 || candidate.riskClass === 2 || candidate.riskClass === 3
      ? candidate.riskClass
      : null;
  if (!intent || !title || !userSummary || !confidence || riskClass === null) return null;

  if (riskClass === 3) {
    return {
      intent,
      title,
      userSummary,
      riskClass: 3,
      requiresApproval: false,
      confidence,
      steps: [],
      unavailableReason: "critical_blocked",
      blockedReasonCode:
        typeof candidate.blockedReasonCode === "string"
          ? candidate.blockedReasonCode
          : "critical_blocked",
      plannerSource: "ai",
      providerStatus: "active",
    };
  }

  if (!Array.isArray(candidate.steps) || candidate.steps.length === 0 || candidate.steps.length > MAX_STEPS) {
    return null;
  }

  const steps: KompisOperatorPlanStep[] = [];
  for (const [index, raw] of candidate.steps.entries()) {
    if (!raw || typeof raw !== "object") return null;
    const row = raw as Record<string, unknown>;
    const toolKey = typeof row.toolKey === "string" ? row.toolKey : "";
    if (!isKompisOperatorToolKey(toolKey)) return null;
    const tool = getKompisOperatorTool(toolKey);
    if (!tool || !tool.available) return null;
    const toolVersion = typeof row.toolVersion === "string" ? row.toolVersion : tool.version;
    if (toolVersion !== tool.version) return null;
    steps.push({
      sequence: index + 1,
      toolKey,
      toolVersion: tool.version,
      purpose:
        typeof row.purpose === "string" && row.purpose.trim()
          ? row.purpose.slice(0, 200)
          : tool.description,
      riskClass: tool.riskClass,
      requiresApproval: tool.requiresApproval || tool.riskClass >= 1,
      safeInput:
        row.safeInput && typeof row.safeInput === "object" && !Array.isArray(row.safeInput)
          ? (row.safeInput as Record<string, unknown>)
          : {},
    });
    const last = steps[steps.length - 1]!;
    if (toolRequiresCoreApproval(toolKey) && isEmptySafeInput(last.safeInput)) {
      return null;
    }
    if (toolRequiresCoreApproval(toolKey)) {
      const scopeCheck = validateCoreApprovalScopeForTool(toolKey, last.safeInput);
      if (!scopeCheck.ok) return null;
    }
  }

  if (confidence === "low") {
    return {
      intent,
      title,
      userSummary,
      riskClass: 0,
      requiresApproval: false,
      confidence: "low",
      steps: [],
      unavailableReason: "low_confidence",
      blockedReasonCode: "low_confidence",
      plannerSource: "ai",
      providerStatus: "active",
    };
  }

  const computedRisk = Math.max(...steps.map((step) => step.riskClass), riskClass) as KompisOperatorRiskClass;
  return {
    intent,
    title,
    userSummary,
    riskClass: computedRisk,
    requiresApproval: computedRisk >= 1,
    confidence,
    steps,
    plannerSource: "ai",
    providerStatus: runtime.providerConfigured ? "active" : "not_configured",
  };
}

export async function planKompisOperatorRequest(
  rawRequest: string,
  options?: { supabase?: import("@supabase/supabase-js").SupabaseClient; organizationId?: string | null },
): Promise<KompisOperatorPlan> {
  const deterministic = planKompisOperatorRequestDeterministic(rawRequest);
  const runtime = getKompisAiRuntimeStatus();
  if (!runtime.liveAiActive) {
    return deterministic;
  }

  const ai = await requestKompisAiPlan(rawRequest, {
    supabase: options?.supabase,
    organizationId: options?.organizationId,
  });
  if (!ai.ok || !ai.candidate) {
    return {
      ...deterministic,
      plannerSource: "ai_fallback",
      providerStatus: ai.status === "cooldown" ? "cooldown" : "fallback",
    };
  }

  const validated = validateAiCandidate(ai.candidate);
  if (!validated) {
    return {
      ...deterministic,
      plannerSource: "ai_fallback",
      providerStatus: "fallback",
    };
  }
  return validated;
}

/** Sync planner used by unit tests and non-async callers. */
export function planKompisOperatorRequestSync(rawRequest: string): KompisOperatorPlan {
  return planKompisOperatorRequestDeterministic(rawRequest);
}

export function planToRpcJson(plan: KompisOperatorPlan): Record<string, unknown> {
  return {
    intent: plan.intent,
    title: plan.title,
    userSummary: plan.userSummary,
    riskClass: plan.riskClass,
    requiresApproval: plan.requiresApproval,
    confidence: plan.confidence,
    unavailableReason: plan.unavailableReason ?? null,
    blockedReasonCode: plan.blockedReasonCode ?? null,
    plannerVersion: PLANNER_VERSION,
    modelIdentifier: plan.plannerSource === "ai" ? "ai_planner_v2" : "deterministic_planner_v2",
    plannerSource: plan.plannerSource,
    providerStatus: plan.providerStatus,
    scope: plan.scope ?? {},
    preparePublishAfterPreview: plan.preparePublishAfterPreview === true,
    steps: plan.steps.map((step) => ({
      sequence: step.sequence,
      toolKey: step.toolKey,
      toolVersion: step.toolVersion,
      purpose: step.purpose,
      riskClass: step.riskClass,
      requiresApproval: step.requiresApproval,
      safeInput: step.safeInput,
    })),
  };
}
