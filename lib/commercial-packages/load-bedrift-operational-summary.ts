/**
 * Bedrift operational summary — Core RPC counts for dashboard/knowledge hubs.
 * null/unavailable ≠ 0. Fail-closed per source. Feature owner: CUSTOMER APP.
 */

import { parseCommunicationList } from "@/lib/app-portal/communications";
import { parseMeetingList } from "@/lib/app-portal/meetings";
import {
  getDocumentManagementCenter,
  parseDocumentManagementCenter,
} from "@/lib/document-knowledge";
import { parseEmployeeKnowledgeCenter } from "@/lib/employee-knowledge-engine";
import { createClient } from "@/lib/supabase/server";

export type CountRead =
  | { kind: "available"; count: number }
  | { kind: "unavailable" };

export type BedriftOperationalSummary = {
  documents: CountRead;
  documentsPending: CountRead;
  knowledgeItems: CountRead;
  knowledgePending: CountRead;
  knowledgeGaps: CountRead;
  communications: CountRead;
  meetings: CountRead;
};

function countAvailable(n: number): CountRead {
  return { kind: "available", count: n };
}

const UNAVAILABLE: CountRead = { kind: "unavailable" };

export async function loadBedriftOperationalSummary(): Promise<BedriftOperationalSummary> {
  const empty: BedriftOperationalSummary = {
    documents: UNAVAILABLE,
    documentsPending: UNAVAILABLE,
    knowledgeItems: UNAVAILABLE,
    knowledgePending: UNAVAILABLE,
    knowledgeGaps: UNAVAILABLE,
    communications: UNAVAILABLE,
    meetings: UNAVAILABLE,
  };

  try {
    const supabase = await createClient();

    const [docsRes, ekeRes, commsRes, meetingsRes] = await Promise.all([
      getDocumentManagementCenter(supabase)
        .then((raw) => ({ ok: true as const, raw }))
        .catch(() => ({ ok: false as const })),
      supabase.rpc("get_customer_employee_knowledge_center"),
      supabase.rpc("list_app_portal_communications", {
        p_communication_type: null,
        p_author_id: null,
        p_status: null,
        p_priority: null,
        p_audience_type: null,
        p_publish_from: null,
        p_publish_to: null,
        p_search: null,
      }),
      supabase.rpc("list_app_portal_meetings", {
        p_meeting_type: null,
        p_organizer_id: null,
        p_status: null,
        p_date_from: null,
        p_date_to: null,
        p_participant_id: null,
        p_outstanding_actions: null,
        p_search: null,
      }),
    ]);

    const summary: BedriftOperationalSummary = { ...empty };

    if (docsRes.ok) {
      const parsed = parseDocumentManagementCenter(docsRes.raw);
      if (parsed?.found && parsed.overview) {
        summary.documents = countAvailable(parsed.overview.total);
        summary.documentsPending = countAvailable(parsed.overview.pending_review);
      } else if (parsed?.found) {
        summary.documents = countAvailable(0);
        summary.documentsPending = countAvailable(0);
      }
    }

    if (!ekeRes.error) {
      const eke = parseEmployeeKnowledgeCenter(ekeRes.data);
      if (eke.has_customer) {
        summary.knowledgeItems = countAvailable(eke.knowledge_items?.length ?? 0);
        summary.knowledgePending = countAvailable(eke.pending_approval?.length ?? 0);
        summary.knowledgeGaps = countAvailable(eke.knowledge_gaps?.length ?? 0);
      }
    }

    if (!commsRes.error) {
      const list = parseCommunicationList(commsRes.data);
      if (list.found !== false) {
        summary.communications = countAvailable(list.items.length);
      }
    }

    if (!meetingsRes.error) {
      const list = parseMeetingList(meetingsRes.data);
      if (list.found !== false) {
        summary.meetings = countAvailable(list.items.length);
      }
    }

    return summary;
  } catch {
    return empty;
  }
}

export function formatCountRead(
  read: CountRead,
  availableTemplate: string,
  unavailableLabel: string,
): string {
  if (read.kind === "unavailable") return unavailableLabel;
  return availableTemplate.replace("{count}", String(read.count));
}
