import type { Metadata } from "next";
import {
  generatePublicLegalMetadata,
  PublicLegalRoutePage,
} from "@/lib/marketing/public-legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return generatePublicLegalMetadata("terms");
}

export default async function TermsPage() {
  return <PublicLegalRoutePage id="terms" />;
}
