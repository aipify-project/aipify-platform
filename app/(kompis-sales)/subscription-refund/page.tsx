import type { Metadata } from "next";
import {
  generatePublicLegalMetadata,
  PublicLegalRoutePage,
} from "@/lib/marketing/public-legal-page";

export async function generateMetadata(): Promise<Metadata> {
  return generatePublicLegalMetadata("subscription");
}

export default async function SubscriptionRefundPage() {
  return <PublicLegalRoutePage id="subscription" />;
}
