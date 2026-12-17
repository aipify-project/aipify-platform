"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CSP_EXAM_KOMPIS_LOCK_EVENT,
  fetchExamKompisLockState,
  type CspExamKompisLockClientState,
} from "@/lib/certified-sales-partner/academy/exam-kompis-lock-client";
import { useOptionalCompanionExperience } from "./CompanionExperienceProvider";

const POLL_MS = 8_000;

/**
 * Closes Companion while a CSP Academy exam lock is active and blocks reopen
 * until the authoritative server lock clears (submit / abandon / expiry).
 */
export function CompanionExamKompisLockSync() {
  const companion = useOptionalCompanionExperience();
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const closeRef = useRef(companion?.closeDrawer);

  useEffect(() => {
    closeRef.current = companion?.closeDrawer;
  }, [companion?.closeDrawer]);

  const apply = useCallback((state: CspExamKompisLockClientState) => {
    const next = state.active === true;
    lockedRef.current = next;
    setLocked(next);
    if (next) {
      closeRef.current?.();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const state = await fetchExamKompisLockState();
      if (!cancelled) apply(state);
    };
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, POLL_MS);

    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent<CspExamKompisLockClientState>).detail;
      if (detail && typeof detail.active === "boolean") {
        apply(detail);
      } else {
        void refresh();
      }
    };
    window.addEventListener(CSP_EXAM_KOMPIS_LOCK_EVENT, onEvent);

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(CSP_EXAM_KOMPIS_LOCK_EVENT, onEvent);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [apply]);

  useEffect(() => {
    if (!companion || !locked) return;
    if (companion.open) {
      companion.closeDrawer();
    }
  }, [companion, locked, companion?.open, companion?.closeDrawer]);

  return null;
}

/** Hook for floating button / open paths — true when server exam lock is active. */
export function useExamKompisLocked(): boolean {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const state = await fetchExamKompisLockState();
      if (!cancelled) setLocked(state.active);
    };
    void refresh();
    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent<CspExamKompisLockClientState>).detail;
      if (detail && typeof detail.active === "boolean") {
        setLocked(detail.active);
      } else {
        void refresh();
      }
    };
    window.addEventListener(CSP_EXAM_KOMPIS_LOCK_EVENT, onEvent);
    return () => {
      cancelled = true;
      window.removeEventListener(CSP_EXAM_KOMPIS_LOCK_EVENT, onEvent);
    };
  }, []);

  return locked;
}
