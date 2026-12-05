import {
  EMAIL_STUDIO_PERSISTENCE_ACTIVATED,
  EMAIL_STUDIO_PUBLISH_ACTIVATED,
  EMAIL_STUDIO_TEST_SEND_ACTIVATED,
} from "./types";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";

export type EmailStudioActionGate =
  | { allowed: true }
  | { allowed: false; reason: "persistence_closed" | "publish_closed" | "test_send_closed" | "transport_closed" };

export function gateEmailStudioSaveDraft(): EmailStudioActionGate {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) {
    return { allowed: false, reason: "persistence_closed" };
  }
  return { allowed: true };
}

export function gateEmailStudioActivate(): EmailStudioActionGate {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED || !EMAIL_STUDIO_PUBLISH_ACTIVATED) {
    return { allowed: false, reason: "publish_closed" };
  }
  return { allowed: true };
}

export function gateEmailStudioTestSend(): EmailStudioActionGate {
  if (!EMAIL_STUDIO_TEST_SEND_ACTIVATED) {
    return { allowed: false, reason: "test_send_closed" };
  }
  const transport = salesPartnerEmailSendGates();
  if (!transport.productionSend && !transport.stagingSend) {
    return { allowed: false, reason: "transport_closed" };
  }
  return { allowed: true };
}
