import {
  SUPPORTED_PAYMENT_EVENT_TYPES,
  type SupportedPaymentEventType,
  WebhookConfigError,
  processPaymentWebhookEvent,
  verifyWebhookSignature,
} from "@/server/services/payment.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-webhook-signature");

  try {
    if (!verifyWebhookSignature(rawBody, signature)) {
      return Response.json(
        { error: "Invalid or missing webhook signature." },
        { status: 401 }
      );
    }
  } catch (error) {
    if (error instanceof WebhookConfigError) {
      console.error(error.message);
      return Response.json(
        { error: "Webhook verification is not configured on the server." },
        { status: 500 }
      );
    }
    throw error;
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json(
      { error: "Webhook body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { error: "Webhook body must be a JSON object." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const externalEventId =
    typeof record.externalEventId === "string"
      ? record.externalEventId.trim()
      : "";
  const paymentReference =
    typeof record.paymentReference === "string"
      ? record.paymentReference.trim()
      : "";
  const eventType =
    typeof record.eventType === "string" ? record.eventType.trim() : "";

  if (!externalEventId || !paymentReference || !eventType) {
    return Response.json(
      {
        error:
          "externalEventId, paymentReference, and eventType are required.",
      },
      { status: 400 }
    );
  }

  if (
    !SUPPORTED_PAYMENT_EVENT_TYPES.includes(
      eventType as SupportedPaymentEventType
    )
  ) {
    return Response.json(
      {
        error: `Unsupported eventType "${eventType}". Supported values: ${SUPPORTED_PAYMENT_EVENT_TYPES.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  try {
    const result = await processPaymentWebhookEvent({
      externalEventId,
      paymentReference,
      eventType: eventType as SupportedPaymentEventType,
    });

    const status = result.outcome === "payment_not_found" ? 404 : 200;
    return Response.json(result, { status });
  } catch (error) {
    console.error("Failed to process payment webhook:", error);
    return Response.json(
      { error: "Unable to process payment webhook event." },
      { status: 500 }
    );
  }
}
