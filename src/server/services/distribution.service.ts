import { AllocationStatus, NotificationStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ALLOCATION_LOCK_KEY = BigInt(4201001);
const EXPECTED_ASSIGNMENTS_PER_LEAD = 3;

interface AllocationRule {
  mandatoryProviderIds: readonly string[];
  rotatingPool: readonly string[];
  rotatingCount: number;
}

export const SERVICE_ALLOCATION_RULES: Readonly<Record<string, AllocationRule>> = {
  "service-1": {
    mandatoryProviderIds: ["provider-1"],
    rotatingPool: ["provider-2", "provider-3", "provider-4"],
    rotatingCount: 2,
  },
  "service-2": {
    mandatoryProviderIds: ["provider-5"],
    rotatingPool: ["provider-6", "provider-7", "provider-8"],
    rotatingCount: 2,
  },
  "service-3": {
    mandatoryProviderIds: ["provider-1", "provider-4"],
    rotatingPool: [
      "provider-2",
      "provider-3",
      "provider-5",
      "provider-6",
      "provider-7",
      "provider-8",
    ],
    rotatingCount: 1,
  },
};

export interface CreateLeadInput {
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceId: string;
  description: string;
}

export interface LeadDistributionResult {
  lead: {
    id: string;
    customerName: string;
    normalizedMobile: string;
    city: string;
    serviceId: string;
    serviceSlug: string;
    description: string;
    allocationStatus: AllocationStatus;
    pendingReason: string | null;
    createdAt: Date;
  };
  assignments: Array<{
    id: string;
    providerId: string;
    providerName: string;
    assignedAt: Date;
  }>;
}

export class ValidationError extends Error {
  readonly details: Record<string, string>;

  constructor(message: string, details: Record<string, string>) {
    super(message);
    this.name = "ValidationError";
    this.details = details;
  }
}

export class ServiceNotFoundError extends Error {
  constructor(serviceId: string) {
    super(`Service "${serviceId}" was not found.`);
    this.name = "ServiceNotFoundError";
  }
}

export class DuplicateLeadError extends Error {
  constructor(normalizedMobile: string, serviceSlug: string) {
    super(
      `An enquiry already exists for mobile number ${normalizedMobile} and service ${serviceSlug}.`
    );
    this.name = "DuplicateLeadError";
  }
}

export function normalizeMobileNumber(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) {
    return null;
  }

  const withoutPlus = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  if (!/^\d+$/.test(withoutPlus)) {
    return null;
  }

  let normalized = withoutPlus;
  if (normalized.length === 12 && normalized.startsWith("91")) {
    normalized = normalized.slice(2);
  } else if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }

  if (normalized.length < 10 || normalized.length > 15) {
    return null;
  }

  return normalized;
}

export function validateCreateLeadInput(body: unknown): CreateLeadInput & {
  normalizedMobile: string;
} {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ValidationError("Request body must be a JSON object.", {});
  }

  const record = body as Record<string, unknown>;
  const details: Record<string, string> = {};

  const customerName =
    typeof record.customerName === "string" ? record.customerName.trim() : "";
  if (!customerName) {
    details.customerName = "customerName is required.";
  } else if (customerName.length > 150) {
    details.customerName = "customerName must be 150 characters or fewer.";
  }

  const rawMobile =
    typeof record.mobileNumber === "string" ? record.mobileNumber : "";
  const normalizedMobile = normalizeMobileNumber(rawMobile);
  if (!rawMobile.trim()) {
    details.mobileNumber = "mobileNumber is required.";
  } else if (!normalizedMobile) {
    details.mobileNumber =
      "mobileNumber must contain a valid 10 to 15 digit phone number.";
  }

  const city = typeof record.city === "string" ? record.city.trim() : "";
  if (!city) {
    details.city = "city is required.";
  } else if (city.length > 100) {
    details.city = "city must be 100 characters or fewer.";
  }

  const serviceId =
    typeof record.serviceId === "string" ? record.serviceId.trim() : "";
  if (!serviceId) {
    details.serviceId = "serviceId is required.";
  }

  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  if (!description) {
    details.description = "description is required.";
  } else if (description.length > 2000) {
    details.description = "description must be 2000 characters or fewer.";
  }

  if (Object.keys(details).length > 0) {
    throw new ValidationError("Invalid lead submission.", details);
  }

  return {
    customerName,
    mobileNumber: rawMobile,
    normalizedMobile: normalizedMobile!,
    city,
    serviceId,
    description,
  };
}

type ProviderWithServices = Prisma.ProviderGetPayload<{
  include: { services: { select: { id: true } } };
}>;

function getIneligibilityReason(
  provider: ProviderWithServices | undefined,
  providerId: string,
  serviceId: string
): string | null {
  if (!provider) {
    return `${providerId} does not exist`;
  }
  if (!provider.services.some((s) => s.id === serviceId)) {
    return `${provider.name} does not offer this service`;
  }
  if (!provider.isActive) {
    return `${provider.name} is inactive`;
  }
  if (provider.subscriptionStatus !== SubscriptionStatus.ACTIVE) {
    return `${provider.name} has subscription status ${provider.subscriptionStatus}`;
  }
  if (provider.monthlyQuotaUsed >= provider.monthlyQuota) {
    return `${provider.name} has exhausted monthly quota (${provider.monthlyQuotaUsed}/${provider.monthlyQuota})`;
  }
  return null;
}

export async function createAndDistributeLead(
  input: CreateLeadInput
): Promise<LeadDistributionResult> {
  const normalizedMobile = normalizeMobileNumber(input.mobileNumber);
  if (!normalizedMobile) {
    throw new ValidationError("Invalid lead submission.", {
      mobileNumber: "mobileNumber must contain a valid 10 to 15 digit phone number.",
    });
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Global transaction-scoped advisory lock serializes allocation across
        // all services because providers and quotas are shared between services.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ALLOCATION_LOCK_KEY})`;

        const service = await tx.service.findFirst({
          where: {
            OR: [{ id: input.serviceId }, { slug: input.serviceId }],
          },
          select: { id: true, slug: true, name: true },
        });

        if (!service) {
          throw new ServiceNotFoundError(input.serviceId);
        }

        const existingLead = await tx.lead.findUnique({
          where: {
            normalizedMobile_serviceId: {
              normalizedMobile,
              serviceId: service.id,
            },
          },
          select: { id: true },
        });

        if (existingLead) {
          throw new DuplicateLeadError(normalizedMobile, service.slug);
        }

        const rule = SERVICE_ALLOCATION_RULES[service.slug];
        if (!rule) {
          const pendingLead = await tx.lead.create({
            data: {
              customerName: input.customerName,
              normalizedMobile,
              city: input.city,
              serviceId: service.id,
              requirementDescription: input.description,
              allocationStatus: AllocationStatus.PENDING_ALLOCATION,
              pendingReason: `No allocation rule is configured for ${service.name}.`,
            },
          });

          return {
            lead: {
              id: pendingLead.id,
              customerName: pendingLead.customerName,
              normalizedMobile: pendingLead.normalizedMobile,
              city: pendingLead.city,
              serviceId: pendingLead.serviceId,
              serviceSlug: service.slug,
              description: pendingLead.requirementDescription,
              allocationStatus: pendingLead.allocationStatus,
              pendingReason: pendingLead.pendingReason,
              createdAt: pendingLead.createdAt,
            },
            assignments: [],
          };
        }

        const candidateIds = Array.from(
          new Set([...rule.mandatoryProviderIds, ...rule.rotatingPool])
        );

        const providers = await tx.provider.findMany({
          where: { id: { in: candidateIds } },
          include: { services: { select: { id: true } } },
        });
        const providerById = new Map(providers.map((p) => [p.id, p]));

        // 1. Validate all mandatory providers first.
        const mandatoryFailures: string[] = [];
        for (const mandatoryId of rule.mandatoryProviderIds) {
          const reason = getIneligibilityReason(
            providerById.get(mandatoryId),
            mandatoryId,
            service.id
          );
          if (reason) {
            mandatoryFailures.push(reason);
          }
        }

        if (mandatoryFailures.length > 0) {
          const pendingLead = await tx.lead.create({
            data: {
              customerName: input.customerName,
              normalizedMobile,
              city: input.city,
              serviceId: service.id,
              requirementDescription: input.description,
              allocationStatus: AllocationStatus.PENDING_ALLOCATION,
              pendingReason: `Mandatory provider unavailable: ${mandatoryFailures.join("; ")}.`,
            },
          });

          return {
            lead: {
              id: pendingLead.id,
              customerName: pendingLead.customerName,
              normalizedMobile: pendingLead.normalizedMobile,
              city: pendingLead.city,
              serviceId: pendingLead.serviceId,
              serviceSlug: service.slug,
              description: pendingLead.requirementDescription,
              allocationStatus: pendingLead.allocationStatus,
              pendingReason: pendingLead.pendingReason,
              createdAt: pendingLead.createdAt,
            },
            assignments: [],
          };
        }

        // 2. Select rotating providers using the persisted AllocationCursor.
        const cursor = await tx.allocationCursor.findUnique({
          where: { serviceId: service.id },
        });

        const poolLength = rule.rotatingPool.length;
        const startPosition = cursor ? ((cursor.position % poolLength) + poolLength) % poolLength : 0;

        const mandatorySet = new Set(rule.mandatoryProviderIds);
        const selectedRotatingIds: string[] = [];
        const skippedRotatingReasons: string[] = [];
        let lastPickedIndex = startPosition;

        for (let offset = 0; offset < poolLength; offset++) {
          if (selectedRotatingIds.length >= rule.rotatingCount) {
            break;
          }

          const poolIndex = (startPosition + offset) % poolLength;
          const providerId = rule.rotatingPool[poolIndex];

          if (mandatorySet.has(providerId) || selectedRotatingIds.includes(providerId)) {
            continue;
          }

          const reason = getIneligibilityReason(
            providerById.get(providerId),
            providerId,
            service.id
          );
          if (reason) {
            skippedRotatingReasons.push(reason);
            continue;
          }

          selectedRotatingIds.push(providerId);
          lastPickedIndex = poolIndex;
        }

        if (selectedRotatingIds.length < rule.rotatingCount) {
          const detailsSuffix =
            skippedRotatingReasons.length > 0
              ? ` Unavailable: ${skippedRotatingReasons.join("; ")}.`
              : "";
          const pendingLead = await tx.lead.create({
            data: {
              customerName: input.customerName,
              normalizedMobile,
              city: input.city,
              serviceId: service.id,
              requirementDescription: input.description,
              allocationStatus: AllocationStatus.PENDING_ALLOCATION,
              pendingReason: `Insufficient eligible rotating providers: need ${rule.rotatingCount}, found ${selectedRotatingIds.length}.${detailsSuffix}`,
            },
          });

          return {
            lead: {
              id: pendingLead.id,
              customerName: pendingLead.customerName,
              normalizedMobile: pendingLead.normalizedMobile,
              city: pendingLead.city,
              serviceId: pendingLead.serviceId,
              serviceSlug: service.slug,
              description: pendingLead.requirementDescription,
              allocationStatus: pendingLead.allocationStatus,
              pendingReason: pendingLead.pendingReason,
              createdAt: pendingLead.createdAt,
            },
            assignments: [],
          };
        }

        const selectedProviderIds = [
          ...rule.mandatoryProviderIds,
          ...selectedRotatingIds,
        ];

        if (
          selectedProviderIds.length !== EXPECTED_ASSIGNMENTS_PER_LEAD ||
          new Set(selectedProviderIds).size !== EXPECTED_ASSIGNMENTS_PER_LEAD
        ) {
          throw new Error(
            `Invariant violation: expected ${EXPECTED_ASSIGNMENTS_PER_LEAD} unique providers for ${service.slug}.`
          );
        }

        // 3. Create the lead, all 3 assignments, consume quotas, and advance the cursor atomically.
        const createdLead = await tx.lead.create({
          data: {
            customerName: input.customerName,
            normalizedMobile,
            city: input.city,
            serviceId: service.id,
            requirementDescription: input.description,
            allocationStatus: AllocationStatus.ASSIGNED,
            pendingReason: null,
          },
        });

        const assignments = [];
        for (const providerId of selectedProviderIds) {
          const assignment = await tx.leadAssignment.create({
            data: {
              leadId: createdLead.id,
              providerId,
            },
            include: {
              provider: { select: { name: true } },
            },
          });

          // Create simulated notification record atomically with each assignment.
          await tx.notification.create({
            data: {
              leadAssignmentId: assignment.id,
              deliveryStatus: NotificationStatus.SENT,
              retryCount: 0,
              lastError: null,
            },
          });

          assignments.push({
            id: assignment.id,
            providerId: assignment.providerId,
            providerName: assignment.provider.name,
            assignedAt: assignment.assignedAt,
          });

          const updatedProvider = await tx.provider.update({
            where: { id: providerId },
            data: {
              monthlyQuotaUsed: { increment: 1 },
            },
            select: {
              id: true,
              name: true,
              monthlyQuota: true,
              monthlyQuotaUsed: true,
            },
          });

          if (updatedProvider.monthlyQuotaUsed > updatedProvider.monthlyQuota) {
            throw new Error(
              `Quota exceeded for ${updatedProvider.name} (${updatedProvider.monthlyQuotaUsed}/${updatedProvider.monthlyQuota}).`
            );
          }
        }

        const nextPosition = (lastPickedIndex + 1) % poolLength;
        const lastProviderId = selectedRotatingIds[selectedRotatingIds.length - 1];

        await tx.allocationCursor.upsert({
          where: { serviceId: service.id },
          update: {
            position: nextPosition,
            lastProviderId,
          },
          create: {
            serviceId: service.id,
            position: nextPosition,
            lastProviderId,
          },
        });

        return {
          lead: {
            id: createdLead.id,
            customerName: createdLead.customerName,
            normalizedMobile: createdLead.normalizedMobile,
            city: createdLead.city,
            serviceId: createdLead.serviceId,
            serviceSlug: service.slug,
            description: createdLead.requirementDescription,
            allocationStatus: createdLead.allocationStatus,
            pendingReason: createdLead.pendingReason,
            createdAt: createdLead.createdAt,
          },
          assignments,
        };
      },
      { maxWait: 10000, timeout: 15000 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new DuplicateLeadError(normalizedMobile, input.serviceId);
    }
    throw error;
  }
}
