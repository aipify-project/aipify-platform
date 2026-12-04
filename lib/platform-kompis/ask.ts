import { searchPlatformKnowledge } from "@/lib/companion-platform-knowledge/search";
import type { PlatformSearchOptions } from "@/lib/companion-platform-knowledge/types";
import type { Translator } from "@/lib/i18n/translate";
import type { UserRole } from "@/lib/tenant/types";
import {
  resolvePlatformKompisModelRoute,
  type PlatformKompisRouteTask,
} from "./model-routing";
import {
  resolvePlatformKompisPageContext,
  toSafePageContextPayload,
} from "./page-context";
import type { PlatformKompisScope } from "./scope";

// Live ask uses Core corpus (searchPlatformKnowledge). KEC audience SQL filter is
// service_role-only and gated by PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED —
// see lib/platform-kompis/retrieval-boundary.ts (no client bypass path).

export type PlatformKompisAskInput = {
  message: string;
  pathname: string;
  scope: PlatformKompisScope;
  userRole: UserRole;
  t: Translator;
  customerAppDict?: Record<string, unknown>;
  task?: PlatformKompisRouteTask;
};

export type PlatformKompisAskResult = {
  ok: boolean;
  answer: string;
  sources: Array<{ id: string; label: string; kind: string }>;
  pageContext: ReturnType<typeof toSafePageContextPayload>;
  modelRoute: ReturnType<typeof resolvePlatformKompisModelRoute>;
  confidence: string | null;
  usedTool: boolean;
  errorCode?: string;
};

function classifyTask(message: string): PlatformKompisRouteTask {
  const q = message.toLowerCase();
  if (/\b(faq|hva betyr|what does|hvor finner|where (is|do)|navigate|meny|menu)\b/i.test(q)) {
    return "faq_lookup";
  }
  if (/\b(analy[sz]e|forklar avvik|explain (the )?variance|revenue|mrr|aggregate)\b/i.test(q)) {
    return "authorized_analysis";
  }
  if (/\b(plan|tool|godkjenn|approve|utkast|draft)\b/i.test(q)) {
    return "tool_planning";
  }
  return "guided_assistance";
}

function getSearchTermsArray(customerApp: Record<string, unknown>, key: string): string[] {
  const parts = key.split(".");
  let current: unknown = customerApp;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return [];
    }
  }
  if (Array.isArray(current)) {
    return current.filter((item): item is string => typeof item === "string");
  }
  if (typeof current === "string") {
    return current
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export async function askPlatformKompis(
  input: PlatformKompisAskInput,
): Promise<PlatformKompisAskResult> {
  const message = input.message.trim();
  const pageContext = resolvePlatformKompisPageContext(input.pathname);
  const task = input.task ?? classifyTask(message);
  const modelRoute = resolvePlatformKompisModelRoute(task);

  if (!message) {
    return {
      ok: false,
      answer: "",
      sources: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: null,
      usedTool: false,
      errorCode: "empty_message",
    };
  }

  if (scopeBlocksPrivateMemory(input.scope, message)) {
    return {
      ok: true,
      answer: input.t("platform.platformKompis.assistant.privateMemoryBlocked"),
      sources: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "high",
      usedTool: false,
    };
  }

  if (scopeBlocksUnauthorizedAnalysis(input.scope, task)) {
    return {
      ok: true,
      answer: input.t("platform.platformKompis.assistant.unauthorizedAnalysis"),
      sources: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "high",
      usedTool: false,
    };
  }

  const customerApp = input.customerAppDict ?? {};
  const searchOptions: PlatformSearchOptions = {
    t: input.t,
    locale: input.scope.locale,
    ctx: {
      locale: input.scope.locale,
      userRole: input.userRole,
    },
    getSearchTermsArray: (key) => getSearchTermsArray(customerApp, key),
  };

  try {
    const search = await searchPlatformKnowledge(message, searchOptions);
    const answerBody = search.answer;
    const parts = [
      answerBody.directAnswer,
      answerBody.explanation,
      ...(answerBody.steps ?? []),
    ].filter((part): part is string => Boolean(part && part.trim()));

    return {
      ok: true,
      answer:
        parts.join("\n\n").trim() ||
        input.t("platform.platformKompis.assistant.unknown"),
      sources: (answerBody.sources ?? []).map((source) => ({
        id: source.id,
        label: source.label,
        kind: source.kind,
      })),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: answerBody.confidence ?? null,
      usedTool: Boolean(answerBody.liveIntegrationToolUsed),
    };
  } catch {
    return {
      ok: false,
      answer: "",
      sources: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: null,
      usedTool: false,
      errorCode: "search_failed",
    };
  }
}

function scopeBlocksPrivateMemory(scope: PlatformKompisScope, message: string): boolean {
  if (scope.allowPrivateCustomerMemory) return false;
  return /\b(pame|personal memory|minne om|private conversation|privat samtale)\b/i.test(
    message,
  );
}

function scopeBlocksUnauthorizedAnalysis(
  scope: PlatformKompisScope,
  task: PlatformKompisRouteTask,
): boolean {
  if (task !== "authorized_analysis") return false;
  // Platform aggregates only for platform operators on the platform workspace.
  return !scope.allowCrossTenantAggregates;
}
