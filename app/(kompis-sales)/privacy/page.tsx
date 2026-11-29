import type { Metadata } from "next";
import {
  generatePublicLegalMetadata,
  PublicLegalRoutePage,
} from "@/lib/marketing/public-legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return generatePublicLegalMetadata("privacy");
}

export default async function PrivacyPage() {
  return <PublicLegalRoutePage id="privacy" />;
}
