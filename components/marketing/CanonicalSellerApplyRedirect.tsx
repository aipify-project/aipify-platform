"use client";

import { useEffect } from "react";

/** Legacy /certified-sales-partner#apply resumes on the canonical seller apply flow. */
export function CanonicalSellerApplyRedirect({ href }: { href: string }) {
  useEffect(() => {
    if (window.location.hash === "#apply") {
      window.location.replace(href);
    }
  }, [href]);
  return null;
}
