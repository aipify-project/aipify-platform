import type { Metadata } from "next";
import SellAliasRedirect from "@/components/marketing/growth-partners/SellAliasRedirect";

/**
 * Campaign short entry for Aipify Seller Program.
 * Not indexable — canonical recruitment page remains /growth-partners.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: "https://aipify.ai/growth-partners" },
};

export default function SellAliasPage() {
  return <SellAliasRedirect />;
}
