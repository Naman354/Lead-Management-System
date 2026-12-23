import { AllocationStatus } from "@prisma/client";
import { verifyTestToolsRequest } from "@/lib/test-tools-auth";
import { prisma } from "@/lib/prisma";
import { getNotificationsOverview } from "@/server/services/notification.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authError = verifyTestToolsRequest(request);
  if (authError) return authError;

  try {
    const [providersRaw, pendingLeadsRaw, paymentsRaw, paymentEvents, notifications] =
      await Promise.all([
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
              select: { slug: true, name: true },
            },
            _count: { select: { assignments: true } },
          },
        }),
        prisma.lead.findMany({
          where: { allocationStatus: AllocationStatus.PENDING_ALLOCATION },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            customerName: true,
            normalizedMobile: true,
            city: true,
            pendingReason: true,
            createdAt: true,
            service: { select: { slug: true, name: true } },
          },
        }),
        prisma.payment.findMany({
          orderBy: { createdAt: "desc" },
          take: 15,
          select: {
            id: true,
            providerId: true,
            amount: true,
            paymentReference: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            provider: { select: { name: true } },
          },
        }),
        prisma.paymentEvent.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            externalEventId: true,
            paymentReference: true,
            eventType: true,
            processingStatus: true,
            createdAt: true,
          },
        }),
        getNotificationsOverview(25),
      ]);

    const providers = providersRaw.map((p) => ({
      id: p.id,
      name: p.name,
      isActive: p.isActive,
      subscriptionStatus: p.subscriptionStatus,
      monthlyQuota: p.monthlyQuota,
      monthlyQuotaUsed: p.monthlyQuotaUsed,
      remainingQuota: Math.max(0, p.monthlyQuota - p.monthlyQuotaUsed),
      totalLeadsReceived: p._count.assignments,
      services: p.services,
    }));

    const payments = paymentsRaw.map((p) => ({
      ...p,
      amount: p.amount.toFixed(2),
      providerName: p.provider.name,
    }));

    return Response.json(
      {
        providers,
        pendingLeads: pendingLeadsRaw,
        payments,
        paymentEvents,
        notifications,
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to fetch test tools state:", error);
    return Response.json(
      { error: "Unable to load testing panel state." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
