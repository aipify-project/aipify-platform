"use client";

import { useEffect } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";

/**
 * Preserve search + a single #apply hash when entering via /sell.
 * Fixes duplicated #apply#apply by normalizing the fragment once.
 */
export default function SellAliasRedirect() {
  useEffect(() => {
    const params = window.location.search || "";
    let hash = window.location.hash || "#apply";
    if (hash.includes("#apply")) {
      hash = "#apply";
    } else if (!hash.startsWith("#")) {
      hash = `#${hash}`;
    }
    window.location.replace(`/growth-partners${params}${hash}`);
  }, []);

  return (
    <main className="kompis-web-sales-shell flex min-h-[40vh] items-center justify-center py-16">
      <AipifyLoader centered />
    </main>
  );
}
