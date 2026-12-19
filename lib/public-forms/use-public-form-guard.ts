"use client";

import { useRef, useState } from "react";

export type VerificationPayload = { token: string; answer: number };

function readPersistedFormStartedAt(persistKey?: string): number {
  const now = Date.now();
  if (!persistKey || typeof window === "undefined") return now;
  try {
    const raw = sessionStorage.getItem(persistKey);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= now) return parsed;
    sessionStorage.setItem(persistKey, String(now));
    return now;
  } catch {
    return now;
  }
}

export function usePublicFormGuard(options?: { persistStartedAtKey?: string }) {
  const formStartedAt = useRef(readPersistedFormStartedAt(options?.persistStartedAtKey));
  const [verification, setVerification] = useState<VerificationPayload | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);

  function onVerified(payload: VerificationPayload) {
    setVerification(payload);
    setVerificationRequired(false);
  }

  function onVerificationReset() {
    setVerification(null);
  }

  function requireVerification(): boolean {
    if (!verification) {
      setVerificationRequired(true);
      return false;
    }
    return true;
  }

  function guardFields(email?: string, extra?: Record<string, unknown>) {
    return {
      ...extra,
      email,
      _verification_token: verification?.token ?? "",
      _verification_answer: verification?.answer ?? -1,
      _form_started_at: formStartedAt.current,
    };
  }

  return {
    formStartedAt,
    verification,
    onVerified,
    onVerificationReset,
    requireVerification,
    guardFields,
    verificationRequired,
  };
}
