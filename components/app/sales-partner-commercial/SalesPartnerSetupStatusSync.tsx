"use client";

import { useEffect, useState } from "react";
import type { RecruitmentLandingDraft } from "@/lib/sales-partner-commercial-product/recruitment-landing";
import type { SetupChecklistItemState } from "@/components/app/sales-partner-commercial/SalesPartnerSetupChecklist";

type Props = {
  inviteComplete: boolean | null;
  onChecklistChange: (items: SetupChecklistItemState[]) => void;
};

/**
 * Core-backed setup completion sync — no UI.
 * Unknown stays null; never invents complete checks.
 */
export function SalesPartnerSetupStatusSync({ inviteComplete, onChecklistChange }: Props) {
  const [landingKnown, setLandingKnown] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [materialsComplete, setMaterialsComplete] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/recruitment", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          landing?: RecruitmentLandingDraft;
        } | null;
        if (cancelled) return;
        setLandingKnown(true);
        setIsPublished(data?.landing?.status === "published");
      } catch {
        if (!cancelled) setLandingKnown(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/materials", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          found?: boolean;
          materials?: unknown[];
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.found) {
          setMaterialsComplete(null);
          return;
        }
        setMaterialsComplete(Array.isArray(data.materials) && data.materials.length > 0);
      } catch {
        if (!cancelled) setMaterialsComplete(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    onChecklistChange([
      { id: "recruitment", complete: landingKnown ? isPublished : null },
      { id: "commission", complete: null },
      { id: "store", complete: null },
      { id: "materials", complete: materialsComplete },
      { id: "invite", complete: inviteComplete },
    ]);
  }, [landingKnown, isPublished, materialsComplete, inviteComplete, onChecklistChange]);

  return null;
}
