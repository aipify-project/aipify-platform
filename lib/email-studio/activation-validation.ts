/**
 * Activation validation — required placeholders and locked footer before publish.
 */

import type { EmailStudioDraft } from "./types";
import { EMAIL_STUDIO_VARIABLES } from "./types";
import { assertAipifyFooterLocked } from "./sections";
import { evaluateEmailStudioContrast } from "./contrast";
import { resolveStudioCompanyDisplayName } from "./design";

export type EmailStudioActivationIssue =
  | "footer_unlocked"
  | "subject_required"
  | "body_required"
  | "sender_placeholder"
  | "unresolved_raw_token"
  | "contrast_warning";

export type EmailStudioActivationValidation = {
  ok: boolean;
  issues: EmailStudioActivationIssue[];
  /** Soft warnings do not hard-block unless policy requires. */
  warnings: EmailStudioActivationIssue[];
  requiredPlaceholdersPresent: string[];
  missingPlaceholders: string[];
};

const RAW_TOKEN = /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/;

export function validateEmailStudioActivation(
  draft: EmailStudioDraft,
): EmailStudioActivationValidation {
  const issues: EmailStudioActivationIssue[] = [];
  const warnings: EmailStudioActivationIssue[] = [];

  if (!assertAipifyFooterLocked(draft.sections)) {
    issues.push("footer_unlocked");
  }
  if (!draft.subject.trim()) issues.push("subject_required");
  if (!draft.body.trim()) issues.push("body_required");

  const sender = resolveStudioCompanyDisplayName(draft.senderDisplayName, "");
  if (!sender || /^NETTSTED/i.test(draft.senderDisplayName)) {
    issues.push("sender_placeholder");
  }

  const blob = [draft.subject, draft.preheader, draft.heading, draft.body, draft.ctaLabel, draft.signature].join(
    "\n",
  );
  // Unresolved tokens are allowed in drafts (synthetic preview fills them) —
  // activation still requires known allowlisted placeholders only when present.
  const present = EMAIL_STUDIO_VARIABLES.filter((v) =>
    blob.includes(`{{${v.templatePlaceholder}}}`),
  ).map((v) => v.templatePlaceholder);
  const missing: string[] = [];

  if (RAW_TOKEN.test(blob)) {
    const unknown = blob.match(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g) ?? [];
    for (const token of unknown) {
      const name = token.replace(/[{}\s]/g, "");
      if (!EMAIL_STUDIO_VARIABLES.some((v) => v.templatePlaceholder === name)) {
        issues.push("unresolved_raw_token");
        missing.push(name);
        break;
      }
    }
  }

  const contrast = evaluateEmailStudioContrast(draft.design);
  if (!contrast.allAaPass || contrast.goldRisk) {
    warnings.push("contrast_warning");
  }

  return {
    ok: issues.length === 0,
    issues,
    warnings,
    requiredPlaceholdersPresent: present,
    missingPlaceholders: missing,
  };
}
