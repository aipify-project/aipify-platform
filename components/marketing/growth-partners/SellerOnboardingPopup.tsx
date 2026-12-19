"use client";

import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AipifyOverlayZIndex } from "@/lib/design/overlay-layer";

const MASCOT_SRC = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";

type Props = {
  open: boolean;
  heading: string;
  setup: string;
  kompis: string;
  received?: string;
  progressLabel: string;
  mascotAlt: string;
};

/**
 * Premium seller onboarding overlay. Shown while Core persistence runs and
 * for the owner-approved minimum presentation after Core confirms success.
 */
export function SellerOnboardingPopup({
  open,
  heading,
  setup,
  kompis,
  received,
  progressLabel,
  mascotAlt,
}: Props) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-slate-900/50 p-4"
      style={{ zIndex: AipifyOverlayZIndex.companionNested }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy="true"
        className="w-full max-w-md rounded-2xl border border-aipify-border bg-aipify-surface px-5 py-7 text-center shadow-xl sm:px-8"
      >
        <div className="aipify-gp-onboard-mascot mx-auto flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
          <Image
            src={MASCOT_SRC}
            alt={mascotAlt}
            width={128}
            height={128}
            className="h-full w-full object-contain"
            priority
          />
        </div>
        <h2 id={titleId} className="mt-5 text-xl font-bold text-aipify-text sm:text-2xl">
          {heading}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-aipify-text-secondary sm:text-base">{setup}</p>
        <p className="mt-2 text-sm leading-relaxed text-aipify-text-secondary">{kompis}</p>
        {received ? (
          <p className="mt-3 text-sm font-medium leading-relaxed text-aipify-text">{received}</p>
        ) : null}
        <div
          className="mt-6 h-2 w-full overflow-hidden rounded-full bg-aipify-surface-muted"
          role="progressbar"
          aria-label={progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="aipify-gp-onboard-progress h-2 rounded-full bg-aipify-companion" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
