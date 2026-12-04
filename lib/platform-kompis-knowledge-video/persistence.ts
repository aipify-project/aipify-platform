/**
 * Knowledge video tables stay fail-closed until SQL YES + applied migration.
 * Flip only via explicit env after owner YES PACK approval.
 */
export function isKompisKnowledgeVideoPersistenceEnabled(): boolean {
  return process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED === "true";
}

export function knowledgeVideoUnavailablePayload() {
  return {
    ok: false as const,
    reason: "knowledge_video_sql_pending" as const,
    persistenceEnabled: false as const,
    message:
      "Kompis Knowledge Video tables are not active. SQL YES + applied migration required before create, publish, or distribution.",
  };
}
