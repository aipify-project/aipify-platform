/**
 * Multi-recipient seller invitation parsing.
 * Recipient count is recruitment reach, not license seat consumption.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SELLER_INVITE_BATCH_MAX = 50;

export type InviteRecipientInput = {
  email?: unknown;
  full_name?: unknown;
};

export type ParsedInviteRecipient = {
  email: string;
  fullName: string;
};

export type InviteRecipientParseResult = {
  recipients: ParsedInviteRecipient[];
  invalid: string[];
  duplicates: string[];
};

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isInviteEmailShape(email: string): boolean {
  return email.length > 0 && email.length <= 320 && EMAIL_RE.test(email);
}

export function parseInviteRecipientLines(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function collectInviteRecipients(input: {
  recipients?: unknown;
  email?: unknown;
  full_name?: unknown;
  pasted?: unknown;
}): InviteRecipientParseResult {
  const collected: ParsedInviteRecipient[] = [];
  const invalid: string[] = [];
  const duplicates: string[] = [];
  const seen = new Set<string>();

  const push = (emailRaw: string, nameRaw: string) => {
    const email = normalizeEmail(emailRaw);
    const fullName = nameRaw.trim().slice(0, 120);
    if (!isInviteEmailShape(email)) {
      if (emailRaw.trim()) invalid.push(emailRaw.trim());
      return;
    }
    if (seen.has(email)) {
      duplicates.push(email);
      return;
    }
    seen.add(email);
    collected.push({ email, fullName });
  };

  if (Array.isArray(input.recipients)) {
    for (const row of input.recipients) {
      if (!row || typeof row !== "object") continue;
      const rec = row as InviteRecipientInput;
      const email = typeof rec.email === "string" ? rec.email : "";
      const name = typeof rec.full_name === "string" ? rec.full_name : "";
      push(email, name);
    }
  }

  if (typeof input.email === "string" && input.email.trim()) {
    const name = typeof input.full_name === "string" ? input.full_name : "";
    push(input.email, name);
  }

  if (typeof input.pasted === "string" && input.pasted.trim()) {
    for (const line of parseInviteRecipientLines(input.pasted)) {
      const angled = line.match(/^(.*)<([^>]+)>$/);
      if (angled) {
        push(angled[2] ?? "", angled[1] ?? "");
      } else {
        push(line, "");
      }
    }
  }

  return {
    recipients: collected.slice(0, SELLER_INVITE_BATCH_MAX),
    invalid,
    duplicates,
  };
}
