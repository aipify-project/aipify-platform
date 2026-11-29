/**
 * Partner message unread badge contract.
 * Never invent unread_count=0 on transport/RPC failure.
 */

export type PartnerMessageUnreadDto =
  | {
      found: true;
      backend_ready: true;
      unread_count: number;
      partner_id?: string;
      scope?: string;
    }
  | {
      found: false;
      backend_ready: boolean;
      error: string;
      unread_count?: undefined;
    };

export const PARTNER_MESSAGE_UNREAD_API_PATH =
  "/api/certified-sales-partner/messages/unread-count" as const;

export function parsePartnerMessageUnreadDto(raw: unknown): PartnerMessageUnreadDto | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (row.found === true && row.backend_ready === true) {
    const count = Number(row.unread_count);
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      found: true,
      backend_ready: true,
      unread_count: Math.floor(count),
      partner_id: typeof row.partner_id === "string" ? row.partner_id : undefined,
      scope: typeof row.scope === "string" ? row.scope : undefined,
    };
  }
  if (row.found === false) {
    return {
      found: false,
      backend_ready: row.backend_ready === true,
      error: typeof row.error === "string" ? row.error : "unread_unavailable",
    };
  }
  return null;
}

/** Badge visible only for proven positive unread. Unavailable ≠ zero. */
export function partnerMessageUnreadBadgeCount(
  dto: PartnerMessageUnreadDto | null,
): number | null {
  if (!dto || dto.found !== true || dto.backend_ready !== true) return null;
  return dto.unread_count > 0 ? dto.unread_count : 0;
}
