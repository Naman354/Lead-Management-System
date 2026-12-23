import { AllocationStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const DEFAULT_PAGE_SIZE = 5;
const MAX_PAGE_SIZE = 50;

function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return parsed;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedProviderId = searchParams.get("providerId")?.trim() || null;
    const rawSearch = searchParams.get("search")?.trim() || "";
    const rawService = searchParams.get("service")?.trim() || "";
    const requestedPage = parsePositiveInt(searchParams.get("page"), 1);
    const pageSize = Math.min(
      parsePositiveInt(searchParams.get("pageSize"), DEFAULT_PAGE_SIZE),
      MAX_PAGE_SIZE
    );

    const [rawProviders, pendingAllocationCount] = await Promise.all([
      prisma.provider.findMany({
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          isActive: true,
          subscriptionStatus: true,
          monthlyQuota: true,
          monthlyQuotaUsed: true,
          services: {
            orderBy: { slug: "asc" },
            select: {
              id: true,
              slug: true,
              name: true,
            },
          },
          _count: {
            select: {
              assignments: true,
            },
          },
        },
      }),
      prisma.lead.count({
        where: { allocationStatus: AllocationStatus.PENDING_ALLOCATION },
      }),
    ]);

    const providers = rawProviders.map((provider) => ({
      id: provider.id,
      name: provider.name,
      isActive: provider.isActive,
      subscriptionStatus: provider.subscriptionStatus,
      monthlyQuota: provider.monthlyQuota,
      monthlyQuotaUsed: provider.monthlyQuotaUsed,
      remainingQuota: Math.max(0, provider.monthlyQuota - provider.monthlyQuotaUsed),
      totalLeadsReceived: provider._count.assignments,
      services: provider.services,
    }));

    if (providers.length === 0) {
      return Response.json(
        {
          providers: [],
          selectedProviderId: null,
          leads: [],
          pagination: {
            page: 1,
            pageSize,
            totalItems: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
          pendingAllocationCount,
          generatedAt: new Date().toISOString(),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const selectedProvider = requestedProviderId
      ? providers.find((provider) => provider.id === requestedProviderId)
      : providers[0];

    if (!selectedProvider) {
      return Response.json(
        { error: `Provider "${requestedProviderId}" was not found.` },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const leadFilter: Prisma.LeadWhereInput = {};

    if (rawService && rawService.toLowerCase() !== "all") {
      leadFilter.service = {
        OR: [{ slug: rawService }, { id: rawService }],
      };
    }

    if (rawSearch) {
      const searchDigits = rawSearch.replace(/\D/g, "");
      const orConditions: Prisma.LeadWhereInput[] = [
        { customerName: { contains: rawSearch, mode: "insensitive" } },
        { normalizedMobile: { contains: rawSearch } },
      ];
      if (searchDigits.length >= 3 && searchDigits !== rawSearch) {
        orConditions.push({ normalizedMobile: { contains: searchDigits } });
      }
      leadFilter.OR = orConditions;
    }

    const where: Prisma.LeadAssignmentWhereInput = {
      providerId: selectedProvider.id,
      ...(Object.keys(leadFilter).length > 0 ? { lead: leadFilter } : {}),
    };

    const totalItems = await prisma.leadAssignment.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const skip = (page - 1) * pageSize;

    const assignments = await prisma.leadAssignment.findMany({
      where,
      orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize,
      select: {
        id: true,
        assignedAt: true,
        lead: {
          select: {
            id: true,
            customerName: true,
            normalizedMobile: true,
            city: true,
            requirementDescription: true,
            createdAt: true,
            service: {
              select: {
                id: true,
                slug: true,
                name: true,
              },
            },
          },
        },
      },
    });

    const leads = assignments.map((assignment) => ({
      assignmentId: assignment.id,
      leadId: assignment.lead.id,
      customerName: assignment.lead.customerName,
      mobileNumber: assignment.lead.normalizedMobile,
      city: assignment.lead.city,
      service: assignment.lead.service,
      description: assignment.lead.requirementDescription,
      assignedAt: assignment.assignedAt.toISOString(),
    }));

    return Response.json(
      {
        providers,
        selectedProviderId: selectedProvider.id,
        leads,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
        pendingAllocationCount,
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to fetch dashboard data:", error);
    return Response.json(
      { error: "Unable to load dashboard data. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
