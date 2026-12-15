/**
 * Owner YES arm for LIVE website publish/rollback via Page Studio.
 * Remains false until an exact owner YES pack is confirmed and a follow-up
 * commit flips this constant. Client bodies must never set this.
 *
 * Does not touch the frozen Website Kompis public answer chain.
 */

/** Package-level LIVE arm — remains false until owner YES follow-up commit. */
export const PAGE_STUDIO_LIVE_PUBLICATION_OWNER_YES_ARMED: boolean = false;

export const PAGE_STUDIO_LIVE_PUBLICATION_YES_TOKEN =
  "YES_WEBSITE_PAGE_STUDIO_LIVE_PUBLISH_ROLLBACK_V1" as const;

export function isPageStudioLivePublicationArmed(): boolean {
  return PAGE_STUDIO_LIVE_PUBLICATION_OWNER_YES_ARMED === true;
}
