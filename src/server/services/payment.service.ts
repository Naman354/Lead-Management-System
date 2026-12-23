import crypto from "node:crypto";
import {
  PaymentEventStatus,
  PaymentStatus,
  Prisma,
  SubscriptionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PAYMENT_LOCK_KEY = BigInt(4202001);
const RESET_MONTHLY_QUOTA = 10;

export const SUPPORTED_PAYMENT_EVENT_TYPES = [
  "payment.succeeded",
  "payment.failed",
] as const;

export type SupportedPaymentEventType = (typeof SUPPORTED_PAYMENT_EVENT_TYPES)[number];

export class PaymentProviderNotFoundError extends Error {
  constructor(providerId: string) {
    super(`Provider "${providerId}" was not found.`);
    this.name = "PaymentProviderNotFoundError";
  }
}

export class PaymentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentValidationError";
  }
}

export class WebhookConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookConfigError";
  }
}

function getWebhookSecret(): string {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret || !secret.trim()) {
    throw new WebhookConfigError("PAYMENT_WEBHOOK_SECRET is not configured.");
  }
  return secret;
}

export function getConfiguredSubscriptionAmount(): string {
  const raw = process.env.SUBSCRIPTION_AMOUNT?.trim() || "999.00";
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return "999.00";
  }
  return parsed.toFixed(2);
}

export function generatePaymentReference(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `PAY-${timestamp}-${suffix}`;
}

export function signWebhookPayload(rawBody: string): string {
  const secret = getWebhookSecret();
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader || !signatureHeader.trim()) {
    return false;
  }

  const normalized = signatureHeader.trim().replace(/^sha256=/i, "");
  if (!/^[0-9a-f]{64}$/i.test(normalized)) {
    return false;
  }

  const expectedHex = signWebhookPayload(rawBody);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(normalized, "hex");

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function createPendingSubscription(providerId: string) {
  const trimmedId = providerId.trim();
  if (!trimmedId) {
    throw new PaymentValidationError("providerId is required.");
  }

  const provider = await prisma.provider.findUnique({
    where: { id: trimmedId },
    select: { id: true, name: true, subscriptionStatus: true },
  });

  if (!provider) {
    throw new PaymentProviderNotFoundError(trimmedId);
  }

  const amount = getConfiguredSubscriptionAmount();
  const paymentReference = generatePaymentReference();

  const payment = await prisma.payment.create({
    data: {
      providerId: provider.id,
      amount: new Prisma.Decimal(amount),
      paymentReference,
      status: PaymentStatus.PENDING,
    },
    select: {
      id: true,
      providerId: true,
      amount: true,
      paymentReference: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    payment: {
      ...payment,
      amount: payment.amount.toFixed(2),
    },
    provider,
  };
}

export interface ProcessPaymentWebhookInput {
  externalEventId: string;
  paymentReference: string;
  eventType: SupportedPaymentEventType;
}

export async function processPaymentWebhookEvent(
  input: ProcessPaymentWebhookInput
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Serialize webhook handling to guarantee idempotent single-reset semantics.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PAYMENT_LOCK_KEY})`;

        const existingEvent = await tx.paymentEvent.findUnique({
          where: { externalEventId: input.externalEventId },
        });

        if (existingEvent) {
          const currentPayment = await tx.payment.findUnique({
            where: { paymentReference: input.paymentReference },
            include: {
              provider: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                  subscriptionStatus: true,
                  monthlyQuota: true,
                  monthlyQuotaUsed: true,
                },
              },
            },
          });

          return {
            outcome: "duplicate_event" as const,
            duplicate: true,
            activated: false,
            quotaReset: false,
            paymentFound: Boolean(currentPayment),
            event: existingEvent,
            payment: currentPayment
              ? {
                  id: currentPayment.id,
                  providerId: currentPayment.providerId,
                  amount: currentPayment.amount.toFixed(2),
                  paymentReference: currentPayment.paymentReference,
                  status: currentPayment.status,
                }
              : null,
            provider: currentPayment?.provider ?? null,
          };
        }

        const payment = await tx.payment.findUnique({
          where: { paymentReference: input.paymentReference },
          include: {
            provider: {
              select: {
                id: true,
                name: true,
                isActive: true,
                subscriptionStatus: true,
                monthlyQuota: true,
                monthlyQuotaUsed: true,
              },
            },
          },
        });

        if (!payment) {
          const ignoredEvent = await tx.paymentEvent.create({
            data: {
              externalEventId: input.externalEventId,
              paymentReference: input.paymentReference,
              eventType: input.eventType,
              processingStatus: PaymentEventStatus.IGNORED,
            },
          });

          return {
            outcome: "payment_not_found" as const,
            duplicate: false,
            activated: false,
            quotaReset: false,
            paymentFound: false,
            event: ignoredEvent,
            payment: null,
            provider: null,
          };
        }

        if (input.eventType === "payment.succeeded") {
          // Only activate and reset quota ONCE per payment, even if a new event ID arrives.
          if (payment.status === PaymentStatus.SUCCEEDED) {
            const ignoredEvent = await tx.paymentEvent.create({
              data: {
                externalEventId: input.externalEventId,
                paymentReference: input.paymentReference,
                eventType: input.eventType,
                processingStatus: PaymentEventStatus.IGNORED,
              },
            });

            return {
              outcome: "already_succeeded" as const,
              duplicate: false,
              activated: false,
              quotaReset: false,
              paymentFound: true,
              event: ignoredEvent,
              payment: {
                id: payment.id,
                providerId: payment.providerId,
                amount: payment.amount.toFixed(2),
                paymentReference: payment.paymentReference,
                status: payment.status,
              },
              provider: payment.provider,
            };
          }

          const updatedPayment = await tx.payment.update({
            where: { id: payment.id },
            data: { status: PaymentStatus.SUCCEEDED },
          });

          const updatedProvider = await tx.provider.update({
            where: { id: payment.providerId },
            data: {
              isActive: true,
              subscriptionStatus: SubscriptionStatus.ACTIVE,
              monthlyQuota: RESET_MONTHLY_QUOTA,
              monthlyQuotaUsed: 0,
            },
            select: {
              id: true,
              name: true,
              isActive: true,
              subscriptionStatus: true,
              monthlyQuota: true,
              monthlyQuotaUsed: true,
            },
          });

          const processedEvent = await tx.paymentEvent.create({
            data: {
              externalEventId: input.externalEventId,
              paymentReference: input.paymentReference,
              eventType: input.eventType,
              processingStatus: PaymentEventStatus.PROCESSED,
            },
          });

          return {
            outcome: "succeeded" as const,
            duplicate: false,
            activated: true,
            quotaReset: true,
            paymentFound: true,
            event: processedEvent,
            payment: {
              id: updatedPayment.id,
              providerId: updatedPayment.providerId,
              amount: updatedPayment.amount.toFixed(2),
              paymentReference: updatedPayment.paymentReference,
              status: updatedPayment.status,
            },
            provider: updatedProvider,
          };
        }

        // eventType === "payment.failed"
        if (payment.status === PaymentStatus.SUCCEEDED) {
          const ignoredEvent = await tx.paymentEvent.create({
            data: {
              externalEventId: input.externalEventId,
              paymentReference: input.paymentReference,
              eventType: input.eventType,
              processingStatus: PaymentEventStatus.IGNORED,
            },
          });

          return {
            outcome: "ignored_after_success" as const,
            duplicate: false,
            activated: false,
            quotaReset: false,
            paymentFound: true,
            event: ignoredEvent,
            payment: {
              id: payment.id,
              providerId: payment.providerId,
              amount: payment.amount.toFixed(2),
              paymentReference: payment.paymentReference,
              status: payment.status,
            },
            provider: payment.provider,
          };
        }

        const failedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        });

        const processedEvent = await tx.paymentEvent.create({
          data: {
            externalEventId: input.externalEventId,
            paymentReference: input.paymentReference,
            eventType: input.eventType,
            processingStatus: PaymentEventStatus.PROCESSED,
          },
        });

        return {
          outcome: "failed" as const,
          duplicate: false,
          activated: false,
          quotaReset: false,
          paymentFound: true,
          event: processedEvent,
          payment: {
            id: failedPayment.id,
            providerId: failedPayment.providerId,
            amount: failedPayment.amount.toFixed(2),
            paymentReference: failedPayment.paymentReference,
            status: failedPayment.status,
          },
          provider: payment.provider,
        };
      },
      { maxWait: 10000, timeout: 15000 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingEvent = await prisma.paymentEvent.findUnique({
        where: { externalEventId: input.externalEventId },
      });
      return {
        outcome: "duplicate_event" as const,
        duplicate: true,
        activated: false,
        quotaReset: false,
        paymentFound: true,
        event: existingEvent,
        payment: null,
        provider: null,
      };
    }
    throw error;
  }
}
