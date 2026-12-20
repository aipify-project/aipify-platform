/**
 * Workspace-scoped Kompis chat retention (sessionStorage).
 * Conversation survives in-workspace navigation; never crosses workspaces
 * or organization/program boundaries.
 */
import { isSafeKompisInternalHref } from "@/lib/kompis-navigation/unsafe";
import type { PlatformKompisWorkspace } from "./scope";
import {
  parseKompisStructuredComponents,
  type KompisStructuredComponent,
} from "./structured-components";

export const PLATFORM_KOMPIS_CHAT_SESSION_VERSION = 1 as const;

export type PlatformKompisChatVideoRecommendation = {
  videoId: string;
  title: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  canonicalOpen: {
    kind: "youtube" | "signed_playback";
    youtubeVideoId?: string;
    requiresSignedUrl: boolean;
  };
};

export type PlatformKompisChatNavigationAction = {
  actionKey: string;
  href: string;
  label: string;
  description?: string;
  iconId: string;
  availability: "available" | "unavailable" | "forbidden" | "unknown";
  surface: string;
};

export type PlatformKompisChatProductCard = {
  id: string;
  title: string;
  href: string | null;
  iconId: string;
  state: string;
  lifetime: boolean;
  checkoutEnabled: boolean;
  priceLabel: string | null;
};

export type PlatformKompisChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ id: string; label: string; href?: string }>;
  actions?: PlatformKompisChatNavigationAction[];
  productCards?: PlatformKompisChatProductCard[];
  videoRecommendations?: PlatformKompisChatVideoRecommendation[];
  components?: KompisStructuredComponent[];
};

export type PlatformKompisChatSession = {
  version: typeof PLATFORM_KOMPIS_CHAT_SESSION_VERSION;
  workspace: PlatformKompisWorkspace;
  organizationKey: string | null;
  programScopeId: string | null;
  messages: PlatformKompisChatMessage[];
  updatedAt: number;
};

function storageKey(workspace: PlatformKompisWorkspace): string {
  return `aipify:platform-kompis:chat:v1:${workspace}`;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
}

function normalizeMessages(raw: unknown): PlatformKompisChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: PlatformKompisChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.content !== "string") continue;
    if (row.role !== "user" && row.role !== "assistant") continue;
    const sources = Array.isArray(row.sources)
      ? row.sources
          .map((source) => {
            if (!source || typeof source !== "object") return null;
            const s = source as Record<string, unknown>;
            if (typeof s.id !== "string" || typeof s.label !== "string") return null;
            const href =
              typeof s.href === "string" &&
              (s.href.startsWith("/platform/") || s.href === "/platform")
                ? s.href
                : undefined;
            return href ? { id: s.id, label: s.label, href } : { id: s.id, label: s.label };
          })
          .filter((s): s is { id: string; label: string; href?: string } => s !== null)
      : undefined;
    let videoRecommendations: PlatformKompisChatVideoRecommendation[] | undefined;
    if (Array.isArray(row.videoRecommendations)) {
      const parsedVideos: PlatformKompisChatVideoRecommendation[] = [];
      for (const item of row.videoRecommendations) {
        if (!item || typeof item !== "object") continue;
        const v = item as Record<string, unknown>;
        if (typeof v.videoId !== "string" || typeof v.title !== "string") continue;
        const open = v.canonicalOpen;
        if (!open || typeof open !== "object") continue;
        const canonical = open as Record<string, unknown>;
        if (canonical.kind !== "youtube" && canonical.kind !== "signed_playback") continue;
        const recommendation: PlatformKompisChatVideoRecommendation = {
          videoId: v.videoId,
          title: v.title,
          durationSeconds:
            typeof v.durationSeconds === "number" && Number.isFinite(v.durationSeconds)
              ? v.durationSeconds
              : null,
          thumbnailUrl: typeof v.thumbnailUrl === "string" ? v.thumbnailUrl : null,
          canonicalOpen: {
            kind: canonical.kind,
            requiresSignedUrl: canonical.requiresSignedUrl === true,
          },
        };
        if (typeof canonical.youtubeVideoId === "string") {
          recommendation.canonicalOpen.youtubeVideoId = canonical.youtubeVideoId;
        }
        parsedVideos.push(recommendation);
      }
      videoRecommendations = parsedVideos;
    }
    let actions: PlatformKompisChatNavigationAction[] | undefined;
    if (Array.isArray(row.actions)) {
      const parsedActions: PlatformKompisChatNavigationAction[] = [];
      for (const item of row.actions) {
        if (!item || typeof item !== "object") continue;
        const a = item as Record<string, unknown>;
        if (typeof a.actionKey !== "string" || typeof a.label !== "string") continue;
        if (typeof a.href !== "string") continue;
        if (!isSafeKompisInternalHref(a.href)) {
          continue;
        }
        if (a.href.includes("://") || a.href.includes("\\")) continue;
        parsedActions.push({
          actionKey: a.actionKey,
          href: a.href,
          label: a.label,
          description: typeof a.description === "string" ? a.description : undefined,
          iconId: typeof a.iconId === "string" ? a.iconId : "nav.help",
          availability:
            a.availability === "unavailable" ||
            a.availability === "forbidden" ||
            a.availability === "unknown"
              ? a.availability
              : "available",
          surface: typeof a.surface === "string" ? a.surface : "platform",
        });
      }
      if (parsedActions.length > 0) actions = parsedActions;
    }
    let productCards: PlatformKompisChatProductCard[] | undefined;
    if (Array.isArray(row.productCards)) {
      const parsedCards: PlatformKompisChatProductCard[] = [];
      for (const item of row.productCards) {
        if (!item || typeof item !== "object") continue;
        const c = item as Record<string, unknown>;
        if (typeof c.id !== "string" || typeof c.title !== "string") continue;
        const href =
          typeof c.href === "string" &&
          (c.href.startsWith("/app/") || c.href === "/app") &&
          !c.href.includes("://")
            ? c.href
            : null;
        parsedCards.push({
          id: c.id,
          title: c.title,
          href,
          iconId: typeof c.iconId === "string" ? c.iconId : "product.generic",
          state: typeof c.state === "string" ? c.state : "unknown",
          lifetime: c.lifetime === true,
          checkoutEnabled: c.checkoutEnabled === true,
          priceLabel: typeof c.priceLabel === "string" ? c.priceLabel : null,
        });
      }
      if (parsedCards.length > 0) productCards = parsedCards;
    }
    const components = parseKompisStructuredComponents(row.components);
    out.push({
      id: row.id,
      role: row.role,
      content: row.content,
      sources,
      actions,
      productCards,
      videoRecommendations,
      components: components.length > 0 ? components : undefined,
    });
  }
  return out;
}

export function readPlatformKompisChatSession(input: {
  workspace: PlatformKompisWorkspace;
  organizationKey?: string | null;
  programScopeId?: string | null;
}): PlatformKompisChatSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(input.workspace));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlatformKompisChatSession>;
    if (parsed.version !== PLATFORM_KOMPIS_CHAT_SESSION_VERSION) return null;
    if (parsed.workspace !== input.workspace) return null;
    const organizationKey =
      typeof parsed.organizationKey === "string" ? parsed.organizationKey : null;
    const programScopeId =
      typeof parsed.programScopeId === "string" ? parsed.programScopeId : null;
    const expectedOrg = input.organizationKey ?? null;
    const expectedProgram = input.programScopeId ?? null;
    if (organizationKey !== expectedOrg) return null;
    if (programScopeId !== expectedProgram) return null;
    return {
      version: PLATFORM_KOMPIS_CHAT_SESSION_VERSION,
      workspace: input.workspace,
      organizationKey,
      programScopeId,
      messages: normalizeMessages(parsed.messages),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writePlatformKompisChatSession(session: PlatformKompisChatSession): void {
  if (!isBrowser()) return;
  try {
    window.sessionStorage.setItem(
      storageKey(session.workspace),
      JSON.stringify({
        ...session,
        version: PLATFORM_KOMPIS_CHAT_SESSION_VERSION,
        updatedAt: Date.now(),
      }),
    );
  } catch {
    // sessionStorage may be unavailable
  }
}

export function clearPlatformKompisChatSession(workspace: PlatformKompisWorkspace): void {
  if (!isBrowser()) return;
  try {
    window.sessionStorage.removeItem(storageKey(workspace));
  } catch {
    // ignore
  }
}
