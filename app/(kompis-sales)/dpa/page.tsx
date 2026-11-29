import type { Metadata } from "next";
import {
  generatePublicLegalMetadata,
  PublicLegalRoutePage,
} from "@/lib/marketing/public-legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return generatePublicLegalMetadata("dpa");
}

export default async function DpaPage() {
  return <PublicLegalRoutePage id="dpa" />;
}
