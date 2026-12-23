import {
  DuplicateLeadError,
  ServiceNotFoundError,
  ValidationError,
  createAndDistributeLead,
  validateCreateLeadInput,
} from "@/server/services/distribution.service";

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

  try {
    const input = validateCreateLeadInput(body);
    const result = await createAndDistributeLead(input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) {
      return Response.json(
        { error: error.message, details: error.details },
        { status: 400 }
      );
    }

    if (error instanceof ServiceNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }

    if (error instanceof DuplicateLeadError) {
      return Response.json({ error: error.message }, { status: 409 });
    }

    console.error("Failed to create and distribute lead:", error);
    return Response.json(
      { error: "An unexpected error occurred while processing the lead." },
      { status: 500 }
    );
  }
}
