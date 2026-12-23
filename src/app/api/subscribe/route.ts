import {
  PaymentProviderNotFoundError,
  PaymentValidationError,
  createPendingSubscription,
} from "@/server/services/payment.service";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const { providerId } = body as Record<string, unknown>;
  if (typeof providerId !== "string" || !providerId.trim()) {
    return Response.json(
      { error: "providerId is required." },
      { status: 400 }
    );
  }

  // Note: intentionally ignores any client-supplied amount and uses server config.
  try {
    const result = await createPendingSubscription(providerId);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof PaymentValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof PaymentProviderNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    console.error("Failed to create pending subscription:", error);
    return Response.json(
      { error: "Unable to create subscription payment right now." },
      { status: 500 }
    );
  }
}
