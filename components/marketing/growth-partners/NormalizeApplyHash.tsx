"use client";

import { useEffect } from "react";

/**
 * Collapse duplicated fragments like #apply#apply → #apply once on mount.
 * Preserves search params and other legitimate hashes.
 */
export default function NormalizeApplyHash() {
  useEffect(() => {
    const raw = window.location.hash || "";
    if (!raw.includes("apply")) return;
    const count = (raw.match(/apply/gi) || []).length;
    if (count <= 1 && raw === "#apply") return;
    if (raw.includes("apply")) {
      const { pathname, search } = window.location;
      window.history.replaceState(null, "", `${pathname}${search}#apply`);
    }
  }, []);

  return null;
}
