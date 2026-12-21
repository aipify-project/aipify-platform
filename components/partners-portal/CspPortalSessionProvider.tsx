"use client";

/**
 * Persistent CSP portal session for the partner shell.
 *
 * Root cause of slow menu navigation: every page remounted
 * `CertifiedSalesPartnerWorkspacePanel`, which re-fetched
 * `GET /api/certified-sales-partner/portal` (Core `csp_get_partner_overview`)
 * and blocked the main pane on loading.
 *
 * This provider lives in the partners layout so the fetch runs once per
 * browser session (plus throttled silent revalidation on focus / auth change).
 * It never caches across users — cleared on auth change / logout.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { classifyCspPortalResponse, type CspPendingStatus } from "@/lib/certified-sales-partner/portal-gate";
import { parseCspPortalView, type CspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { CSP_PORTAL_CLIENT_FETCH_TIMEOUT_MS } from "@/lib/sales-partner-app-migration/phase-c-shared-surfaces";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser-client";
import { AipifyLoader } from "@/components/ui/aipify-loader";

export type CspPortalSessionState =
  | "loading"
  | "ready"
  | "closed"
  | "error"
  | "unauthorized"
  | "not_registered"
  | "pending";

type SessionValue = {
  state: CspPortalSessionState;
  portal: CspPortalView | null;
  pendingStatus: CspPendingStatus | null;
  detail: string | null;
  reload: (opts?: { silent?: boolean }) => Promise<void>;
};

const CspPortalSessionContext = createContext<SessionValue | null>(null);

/** Shared with child panels — same contract as the previous workspace-local context. */
const CspPortalViewContext = createContext<CspPortalView | null>(null);

/** Minimum gap between silent focus/visibility revalidations (ms). */
const SILENT_REVALIDATE_MIN_MS = 60_000;

export function useCspPortal(): CspPortalView | null {
  return useContext(CspPortalViewContext);
}

export function useCspPortalSession(): SessionValue {
  const value = useContext(CspPortalSessionContext);
  if (!value) {
    throw new Error("useCspPortalSession requires CspPortalSessionProvider");
  }
  return value;
}

/** Optional — WorkspacePanel can fall back when rendered outside the layout provider (tests). */
export function useOptionalCspPortalSession(): SessionValue | null {
  return useContext(CspPortalSessionContext);
}

/** Keep list pages from collapsing to an empty card while the portal session is still loading. */
export function CspPortalUnavailableFallback() {
  const session = useOptionalCspPortalSession();
  if (!session || session.state === "loading" || (session.state === "ready" && !session.portal)) {
    return <AipifyLoader centered />;
  }
  return null;
}

type Props = { children: ReactNode };

export function CspPortalSessionProvider({ children }: Props) {
  const [state, setState] = useState<CspPortalSessionState>("loading");
  const [portal, setPortal] = useState<CspPortalView | null>(null);
  const [pendingStatus, setPendingStatus] = useState<CspPendingStatus | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const hasLoadedOnce = useRef(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const lastSilentAt = useRef(0);
  const loadSeq = useRef(0);

  const reload = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true && hasLoadedOnce.current;
    if (silent) {
      const now = Date.now();
      if (now - lastSilentAt.current < SILENT_REVALIDATE_MIN_MS) return;
      lastSilentAt.current = now;
    }

    // Coalesce concurrent callers onto one in-flight fetch; never drop a
    // non-silent follow-up that arrived while a silent refresh was running.
    if (inFlight.current) {
      await inFlight.current;
      if (silent) return;
    }

    // Keep the previous ready portal visible during refresh so menu navigation
    // does not blank the main pane. Only the first load shows a loading gate.
    if (!silent && !hasLoadedOnce.current) {
      setState("loading");
      setPortal(null);
      setPendingStatus(null);
    }

    const seq = ++loadSeq.current;
    const run = (async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), CSP_PORTAL_CLIENT_FETCH_TIMEOUT_MS);
      try {
        const res = await fetch("/api/certified-sales-partner/portal", {
          cache: "no-store",
          signal: controller.signal,
        });
        const raw = await res.text();
        let data: unknown = {};
        let parsedJson = true;
        try {
          data = raw ? JSON.parse(raw) : {};
        } catch {
          parsedJson = false;
          data = { error: "upstream_unavailable", detail: raw };
        }
        if (seq !== loadSeq.current) return;
        if (!parsedJson) {
          setPortal(null);
          setPendingStatus(null);
          setDetail(null);
          setState("error");
          hasLoadedOnce.current = true;
          return;
        }
        const gate = classifyCspPortalResponse(res.status, data);
        switch (gate.kind) {
          case "unauthorized":
            setPortal(null);
            setPendingStatus(null);
            setDetail(null);
            setState("unauthorized");
            break;
          case "not_registered":
            setPortal(null);
            setPendingStatus(null);
            setDetail(null);
            setState("not_registered");
            break;
          case "backend_closed":
            setPortal(null);
            setPendingStatus(null);
            setDetail(gate.detail);
            setState("closed");
            break;
          case "error":
            if (!silent) {
              setPortal(null);
              setPendingStatus(null);
              setDetail(gate.detail);
              setState("error");
            }
            break;
          case "pending":
            setPortal(null);
            setPendingStatus(gate.status);
            setDetail(null);
            setState("pending");
            break;
          case "ready":
            setPortal(parseCspPortalView(data));
            setPendingStatus(null);
            setDetail(null);
            setState("ready");
            break;
        }
        hasLoadedOnce.current = true;
        if (silent) lastSilentAt.current = Date.now();
      } catch (err) {
        if (seq !== loadSeq.current) return;
        if (!silent) {
          setPortal(null);
          setPendingStatus(null);
          const timedOut =
            err instanceof DOMException
              ? err.name === "AbortError"
              : err instanceof Error && err.name === "AbortError";
          setDetail(timedOut ? "portal_load_timeout" : null);
          setState("error");
        }
      } finally {
        window.clearTimeout(timeout);
      }
    })();

    inFlight.current = run;
    await run;
    if (inFlight.current === run) inFlight.current = null;
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onFocus = () => {
      void reload({ silent: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    const supabase = getBrowserSupabaseClient();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // Keep portal data across soft navigation and quiet token refresh.
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      hasLoadedOnce.current = false;
      lastSilentAt.current = 0;
      void reload();
    });

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      sub.subscription.unsubscribe();
    };
  }, [reload]);

  const session = useMemo(
    () => ({ state, portal, pendingStatus, detail, reload }),
    [state, portal, pendingStatus, detail, reload],
  );

  return (
    <CspPortalSessionContext.Provider value={session}>
      <CspPortalViewContext.Provider value={state === "ready" ? portal : null}>
        {children}
      </CspPortalViewContext.Provider>
    </CspPortalSessionContext.Provider>
  );
}
