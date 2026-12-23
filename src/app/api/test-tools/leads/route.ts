import crypto from "node:crypto";
import { verifyTestToolsRequest } from "@/lib/test-tools-auth";
import { createAndDistributeLead } from "@/server/services/distribution.service";

const ALLOWED_COUNTS = new Set([1, 10, 20]);
const SERVICE_SLUGS = ["service-1", "service-2", "service-3"] as const;
const CITIES = ["Bengaluru", "Mumbai", "Pune", "Delhi", "Chennai", "Hyderabad"] as const;

export async function POST(request: Request) {
  const authError = verifyTestToolsRequest(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const count =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).count
      : undefined;

  if (typeof count !== "number" || !ALLOWED_COUNTS.has(count)) {
    return Response.json(
      { error: "count must be 1, 10, or 20." },
      { status: 400 }
    );
  }

  const batchTag = Date.now().toString().slice(-5);
  const randomPrefix = String(crypto.randomInt(10, 90));

  const tasks = Array.from({ length: count }, (_, idx) => {
    const serviceSlug = SERVICE_SLUGS[idx % SERVICE_SLUGS.length];
    const city = CITIES[idx % CITIES.length];
    // Unique 10-digit mobile: 9 + 2 random digits + 5 timestamp digits + 2 index digits
    const mobileNumber = `9${randomPrefix}${batchTag}${String(idx).padStart(2, "0")}`;

    return createAndDistributeLead({
      customerName: `Test Lead ${batchTag}-${idx + 1}`,
      mobileNumber,
      city,
      serviceId: serviceSlug,
      description: `Automated test enquiry #${idx + 1} (batch ${batchTag}) for ${serviceSlug}.`,
    });
  });

  const settled = await Promise.allSettled(tasks);

  let assigned = 0;
  let pending = 0;
  let failed = 0;
  const results: Array<{
    leadId?: string;
    serviceSlug?: string;
    allocationStatus?: string;
    assignmentCount?: number;
    pendingReason?: string | null;
    error?: string;
  }> = [];

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      const { lead, assignments } = outcome.value;
      if (lead.allocationStatus === "ASSIGNED") {
        assigned++;
      } else {
        pending++;
      }
      results.push({
        leadId: lead.id,
        serviceSlug: lead.serviceSlug,
        allocationStatus: lead.allocationStatus,
        assignmentCount: assignments.length,
        pendingReason: lead.pendingReason,
      });
    } else {
      failed++;
      results.push({
        error:
          outcome.reason instanceof Error
            ? outcome.reason.message
            : "Unknown allocation error.",
      });
    }
  }

  return Response.json(
    { requested: count, assigned, pending, failed, results },
    { status: 201 }
  );
}
