"use client";

import { useEffect } from "react";

/** Scroll to #plans when deep-linked with ?tab=pricing. */
export function ProductStoreScrollTarget({ tab }: { tab: string }) {
  useEffect(() => {
    if (tab !== "pricing") return;
    const el = document.getElementById("plans");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [tab]);
  return null;
}
