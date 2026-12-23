import { verifyTestToolsRequest } from "@/lib/test-tools-auth";
import {
  NotificationNotFoundError,
  NotificationOperationError,
  retryFailedNotification,
  simulateNotificationFailure,
} from "@/server/services/notification.service";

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
  const action = typeof record.action === "string" ? record.action : "";

  try {
    if (action === "simulate_failure") {
      const notificationId =
        typeof record.notificationId === "string"
          ? record.notificationId.trim() || undefined
          : undefined;
      const errorMessage =
        typeof record.errorMessage === "string"
          ? record.errorMessage.trim() || undefined
          : undefined;

      const notification = await simulateNotificationFailure({
        notificationId,
        errorMessage,
      });
      return Response.json({ notification });
    }

    if (action === "retry") {
      const notificationId =
        typeof record.notificationId === "string"
          ? record.notificationId.trim()
          : "";
      if (!notificationId) {
        return Response.json(
          { error: "notificationId is required for retry." },
          { status: 400 }
        );
      }

      const result = await retryFailedNotification(notificationId);
      return Response.json(result);
    }

    return Response.json(
      { error: 'Unsupported action. Use "simulate_failure" or "retry".' },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof NotificationNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof NotificationOperationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Notification test action failed:", error);
    return Response.json(
      { error: "Notification action failed." },
      { status: 500 }
    );
  }
}
