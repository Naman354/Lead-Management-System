import crypto from "node:crypto";
import { verifyTestToolsRequest } from "@/lib/test-tools-auth";
import { POST as handlePaymentWebhook } from "@/app/api/webhook/payment-success/route";
import {
  SUPPORTED_PAYMENT_EVENT_TYPES,
  type SupportedPaymentEventType,
  signWebhookPayload,
} from "@/server/services/payment.service";

export async function POST(request: Request) {
  const authError = verifyTestToolsRequest(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Body must be a JSON object." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const paymentReference =
    typeof record.paymentReference === "string"
      ? record.paymentReference.trim()
      : "";
  const eventType =
    typeof record.eventType === "string" ? record.eventType.trim() : "";
  const suppliedEventId =
    typeof record.externalEventId === "string"
      ? record.externalEventId.trim()
      : "";
  const invalidSignature = record.invalidSignature === true;

  if (!paymentReference || !eventType) {
    return Response.json(
      { error: "paymentReference and eventType are required." },
      { status: 400 }
    );
  }

  if (
    !SUPPORTED_PAYMENT_EVENT_TYPES.includes(
      eventType as SupportedPaymentEventType
    )
  ) {
    return Response.json(
      { error: `Unsupported eventType "${eventType}".` },
      { status: 400 }
    );
  }

  const externalEventId =
    suppliedEventId ||
    `evt_sim_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

  const rawBody = JSON.stringify({
    externalEventId,
    paymentReference,
    eventType,
  });

  const validSignature = signWebhookPayload(rawBody);
  const signatureToSend = invalidSignature
    ? `${validSignature.slice(0, -1)}${validSignature.endsWith("0") ? "1" : "0"}`
    : validSignature;

  // Dispatch through the actual webhook route handler so HMAC verification & DB logic are shared.
  const webhookRequest = new Request("http://internal/api/webhook/payment-success", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webhook-signature": signatureToSend,
    },
    body: rawBody,
  });

  const webhookResponse = await handlePaymentWebhook(webhookRequest);
  const webhookBody = await webhookResponse.json();

  return Response.json({
    webhookStatus: webhookResponse.status,
    webhookBody,
    externalEventId,
    paymentReference,
    eventType,
    sentInvalidSignature: invalidSignature,
  });
}
