import type { Metadata } from "next";
import {
  generatePublicLegalMetadata,
  PublicLegalRoutePage,
} from "@/lib/marketing/public-legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return generatePublicLegalMetadata("cookies");
}

export default async function CookiesPage() {
  return <PublicLegalRoutePage id="cookies" />;
}
