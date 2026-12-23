import { NotificationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class NotificationNotFoundError extends Error {
  constructor(id: string) {
    super(`Notification "${id}" was not found.`);
    this.name = "NotificationNotFoundError";
  }
}

export class NotificationOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotificationOperationError";
  }
}

const DEFAULT_SIMULATED_ERROR =
  "Simulated delivery failure: temporary downstream gateway timeout.";

export async function simulateNotificationFailure(input: {
  notificationId?: string;
  errorMessage?: string;
}) {
  const errorText = input.errorMessage?.trim() || DEFAULT_SIMULATED_ERROR;

  const target = input.notificationId
    ? await prisma.notification.findUnique({
        where: { id: input.notificationId },
      })
    : await prisma.notification.findFirst({
        where: { deliveryStatus: { not: NotificationStatus.FAILED } },
        orderBy: { createdAt: "desc" },
      });

  if (!target) {
    throw new NotificationOperationError(
      input.notificationId
        ? `Notification "${input.notificationId}" was not found.`
        : "No delivered notification is available to fail. Generate a lead first."
    );
  }

  return prisma.notification.update({
    where: { id: target.id },
    data: {
      deliveryStatus: NotificationStatus.FAILED,
      lastError: errorText,
    },
    include: {
      leadAssignment: {
        select: {
          id: true,
          lead: { select: { id: true, customerName: true, normalizedMobile: true } },
          provider: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function retryFailedNotification(notificationId: string) {
  return prisma.$transaction(async (tx) => {
    const notification = await tx.notification.findUnique({
      where: { id: notificationId },
      include: {
        leadAssignment: {
          select: {
            id: true,
            lead: { select: { id: true, customerName: true, normalizedMobile: true } },
            provider: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!notification) {
      throw new NotificationNotFoundError(notificationId);
    }

    if (notification.deliveryStatus === NotificationStatus.SENT) {
      return {
        notification,
        retried: false,
        message: "Notification was already delivered (simulated).",
      };
    }

    // Retry updates only the Notification row; never creates or modifies LeadAssignment.
    const updated = await tx.notification.update({
      where: { id: notification.id },
      data: {
        deliveryStatus: NotificationStatus.SENT,
        retryCount: { increment: 1 },
        lastError: null,
      },
      include: {
        leadAssignment: {
          select: {
            id: true,
            lead: { select: { id: true, customerName: true, normalizedMobile: true } },
            provider: { select: { id: true, name: true } },
          },
        },
      },
    });

    return {
      notification: updated,
      retried: true,
      message: `Simulated delivery succeeded on retry #${updated.retryCount}.`,
    };
  });
}

export async function getNotificationsOverview(limit = 20) {
  const [countsRaw, failedNotifications, recentNotifications] = await Promise.all([
    prisma.notification.groupBy({
      by: ["deliveryStatus"],
      _count: { _all: true },
    }),
    prisma.notification.findMany({
      where: { deliveryStatus: NotificationStatus.FAILED },
      orderBy: { updatedAt: "desc" },
      take: limit,
      include: {
        leadAssignment: {
          select: {
            id: true,
            lead: { select: { id: true, customerName: true, normalizedMobile: true } },
            provider: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.notification.findMany({
      orderBy: { updatedAt: "desc" },
      take: limit,
      include: {
        leadAssignment: {
          select: {
            id: true,
            lead: { select: { id: true, customerName: true, normalizedMobile: true } },
            provider: { select: { id: true, name: true } },
          },
        },
      },
    }),
  ]);

  const counts = {
    SENT: 0,
    FAILED: 0,
    PENDING: 0,
  };
  for (const row of countsRaw) {
    counts[row.deliveryStatus] = row._count._all;
  }

  return {
    counts,
    failedNotifications,
    recentNotifications,
  };
}
