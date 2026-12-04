/**
 * APP Voice of the Customer submit contract — validation + safe context only.
 * Persistence remains Core RPC submit_voc_feedback.
 */

import { FEEDBACK_PRIORITIES, FEEDBACK_TYPES, type FeedbackPriority, type FeedbackType } from "./constants";

export type VocSubmitPayload = {
  feedback_type: FeedbackType;
  title: string;
  description: string;
  priority: FeedbackPriority;
  wants_response: boolean;
  page_url: string;
  browser_info: string;
  device_type: "mobile" | "desktop" | "tablet" | "";
  idempotency_key: string | null;
};

export type VocSubmitDenial =
  | "empty_title"
  | "empty_description"
  | "invalid_type"
  | "invalid_priority"
  | "unauthorized"
  | "forbidden"
  | "workspace_unavailable"
  | "unavailable"
  | "rate_limited";

const SECRETISH = /(token|secret|password|api[_-]?key|authorization|cookie|session)/i;

/** Pathname only — drop query/hash and reject secret-looking segments. */
export function sanitizeFeedbackPageUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let path = raw.trim();
  try {
    if (/^https?:\/\//i.test(path)) {
      path = new URL(path).pathname;
    }
  } catch {
    /* keep raw path-like input */
  }
  path = path.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/")) return "";
  if (SECRETISH.test(path)) return "";
  return path.slice(0, 500);
}

export function sanitizeBrowserInfo(raw: unknown): string {
  if (typeof raw !== "string") return "";
  // Truncate aggressively — not a fingerprint store.
  return raw.trim().slice(0, 120);
}

export function parseVocSubmitBody(
  body: Record<string, unknown> | null,
): { ok: true; payload: VocSubmitPayload } | { ok: false; error: VocSubmitDenial } {
  if (!body) return { ok: false, error: "unavailable" };

  const feedbackType = String(body.feedback_type ?? "").trim();
  if (!FEEDBACK_TYPES.includes(feedbackType as FeedbackType)) {
    return { ok: false, error: "invalid_type" };
  }

  const priority = String(body.priority ?? "medium").trim();
  if (!FEEDBACK_PRIORITIES.includes(priority as FeedbackPriority)) {
    return { ok: false, error: "invalid_priority" };
  }

  const title = String(body.title ?? "").trim().slice(0, 200);
  if (!title) return { ok: false, error: "empty_title" };

  const description = String(body.description ?? "").trim().slice(0, 8000);
  if (!description) return { ok: false, error: "empty_description" };

  const deviceRaw = String(body.device_type ?? "").trim();
  const device_type =
    deviceRaw === "mobile" || deviceRaw === "desktop" || deviceRaw === "tablet"
      ? deviceRaw
      : "";

  const idem =
    typeof body.idempotency_key === "string" && body.idempotency_key.trim()
      ? body.idempotency_key.trim().slice(0, 120)
      : null;

  return {
    ok: true,
    payload: {
      feedback_type: feedbackType as FeedbackType,
      title,
      description,
      priority: priority as FeedbackPriority,
      wants_response: body.wants_response === true,
      page_url: sanitizeFeedbackPageUrl(body.page_url),
      browser_info: sanitizeBrowserInfo(body.browser_info),
      device_type,
      idempotency_key: idem,
    },
  };
}

export function mapVocSubmitError(message: string | null | undefined): VocSubmitDenial {
  const m = (message ?? "").toLowerCase();
  if (m.includes("not authenticated")) return "unauthorized";
  // Core raises "Not authorized" when tenant resolve is not ready_candidate.
  if (
    m.includes("not authorized") ||
    m.includes("ready_candidate") ||
    m.includes("company_id") ||
    m.includes("no customer") ||
    m.includes("organization") ||
    m.includes("selection_required") ||
    m.includes("membership_missing")
  ) {
    return "workspace_unavailable";
  }
  if (m.includes("unauthorized")) return "unauthorized";
  if (m.includes("forbidden")) return "forbidden";
  if (m.includes("empty_title")) return "empty_title";
  if (m.includes("empty_description")) return "empty_description";
  if (m.includes("invalid")) return "invalid_type";
  if (m.includes("foreign key") || m.includes("violates foreign key")) return "unavailable";
  return "unavailable";
}

export const VOC_SUBMIT_ERROR_KEYS: Record<VocSubmitDenial, string> = {
  empty_title: "customerApp.voiceOfCustomer.errors.emptyTitle",
  empty_description: "customerApp.voiceOfCustomer.errors.emptyDescription",
  invalid_type: "customerApp.voiceOfCustomer.errors.invalid",
  invalid_priority: "customerApp.voiceOfCustomer.errors.invalid",
  unauthorized: "customerApp.voiceOfCustomer.errors.unauthorized",
  forbidden: "customerApp.voiceOfCustomer.errors.forbidden",
  workspace_unavailable: "customerApp.voiceOfCustomer.errors.workspaceUnavailable",
  unavailable: "customerApp.voiceOfCustomer.errors.unavailable",
  rate_limited: "customerApp.voiceOfCustomer.errors.rateLimited",
};
