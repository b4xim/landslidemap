import Razorpay from "razorpay";
import { PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { sha256Hex, signHmacSha256, timingSafeEqualHex } from "@/lib/crypto";
import { logAuditEvent } from "@/services/audit";

export function getRazorpayClient(): Razorpay {
  const env = getEnv();
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay API credentials are not configured");
  }
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

export function verifyCheckoutSubscriptionSignature(params: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? getEnv().RAZORPAY_KEY_SECRET;
  if (!keySecret) return false;
  const payload = `${params.razorpayPaymentId}|${params.razorpaySubscriptionId}`;
  const expected = signHmacSha256(payload, keySecret);
  return timingSafeEqualHex(expected, params.razorpaySignature);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? getEnv().RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !params.signatureHeader) return false;
  const expected = signHmacSha256(params.rawBody, secret);
  return timingSafeEqualHex(expected, params.signatureHeader);
}

export async function createRazorpaySubscriptionForUser(userId: string) {
  const env = getEnv();
  const plan = await prisma.subscriptionPlan.findFirst({
    where: { code: "landslide-map-premium", isActive: true },
  });
  if (!plan) {
    throw new Error("Subscription plan not found");
  }

  const razorpayPlanId = plan.razorpayPlanId || env.RAZORPAY_PLAN_ID;
  if (!razorpayPlanId) {
    throw new Error("RAZORPAY_PLAN_ID is not configured");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) throw new Error("User not found");

  const client = getRazorpayClient();
  const rzpSub = await client.subscriptions.create({
    plan_id: razorpayPlanId,
    total_count: 120,
    customer_notify: 1,
    notes: {
      userId: user.id,
      email: user.email,
      planCode: plan.code,
    },
  });

  const subRecord = await prisma.subscription.create({
    data: {
      userId: user.id,
      planId: plan.id,
      razorpaySubscriptionId: rzpSub.id,
      shortUrl: rzpSub.short_url ?? null,
      status: SubscriptionStatus.CREATED,
    },
  });

  return {
    subscription: subRecord,
    razorpaySubscriptionId: rzpSub.id,
    razorpayKeyId: env.RAZORPAY_KEY_ID,
    planName: plan.name,
    amountPaise: plan.pricePaise,
    currency: plan.currency,
    prefill: {
      name: user.profile?.fullName ?? "",
      email: user.email,
      contact: user.profile?.phone ?? "",
    },
  };
}

export async function confirmCheckoutPaymentSignature(params: {
  userId: string;
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
}) {
  const valid = verifyCheckoutSubscriptionSignature({
    razorpayPaymentId: params.razorpayPaymentId,
    razorpaySubscriptionId: params.razorpaySubscriptionId,
    razorpaySignature: params.razorpaySignature,
  });

  if (!valid) {
    throw new Error("Invalid Razorpay payment signature");
  }

  const sub = await prisma.subscription.findUnique({
    where: { razorpaySubscriptionId: params.razorpaySubscriptionId },
    include: { plan: true },
  });

  if (!sub || sub.userId !== params.userId) {
    throw new Error("Subscription record not found for this user");
  }

  // Fetch authoritative subscription status from Razorpay API before granting access
  const client = getRazorpayClient();
  const rzpSub = await client.subscriptions.fetch(params.razorpaySubscriptionId);
  const rzpPayment = await client.payments.fetch(params.razorpayPaymentId);

  const isCapturedOrAuthorized =
    rzpPayment.status === "captured" || rzpPayment.status === "authorized";
  if (!isCapturedOrAuthorized) {
    throw new Error(`Payment not confirmed by Razorpay (status: ${rzpPayment.status})`);
  }

  const periodStart = rzpSub.current_start ? new Date(rzpSub.current_start * 1000) : new Date();
  const periodEnd = rzpSub.current_end
    ? new Date(rzpSub.current_end * 1000)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const nextStatus =
    rzpSub.status === "active"
      ? SubscriptionStatus.ACTIVE
      : rzpSub.status === "authenticated"
      ? SubscriptionStatus.ACTIVE
      : SubscriptionStatus.PENDING;

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: sub.id },
      data: {
        status: nextStatus,
        razorpayCustomerId: rzpSub.customer_id ?? null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        lastPaymentStatus: rzpPayment.status,
      },
    });

    await tx.payment.upsert({
      where: { razorpayPaymentId: params.razorpayPaymentId },
      update: {
        status: rzpPayment.status === "captured" ? PaymentStatus.CAPTURED : PaymentStatus.AUTHORIZED,
        method: rzpPayment.method ?? null,
        paidAt: new Date(),
      },
      create: {
        userId: params.userId,
        subscriptionId: sub.id,
        razorpayPaymentId: params.razorpayPaymentId,
        razorpayOrderId: rzpPayment.order_id ?? null,
        razorpayInvoiceId: rzpPayment.invoice_id ?? null,
        amountPaise: Number(rzpPayment.amount) || sub.plan.pricePaise,
        currency: rzpPayment.currency || "INR",
        gateway: "RAZORPAY",
        method: rzpPayment.method ?? null,
        status: rzpPayment.status === "captured" ? PaymentStatus.CAPTURED : PaymentStatus.AUTHORIZED,
        paidAt: new Date(),
      },
    });
  });

  await logAuditEvent({
    actorId: params.userId,
    action: "SUBSCRIPTION_PAYMENT_VERIFIED",
    targetType: "Subscription",
    targetId: sub.id,
    metadata: {
      razorpaySubscriptionId: params.razorpaySubscriptionId,
      razorpayPaymentId: params.razorpayPaymentId,
      status: nextStatus,
    },
  });

  return { status: nextStatus, currentPeriodEnd: periodEnd };
}

export async function cancelRazorpaySubscription(params: {
  userId: string;
  subscriptionId: string;
  cancelAtCycleEnd?: boolean;
}) {
  const sub = await prisma.subscription.findUnique({
    where: { id: params.subscriptionId },
  });

  if (!sub || sub.userId !== params.userId) {
    throw new Error("Subscription not found");
  }
  if (!sub.razorpaySubscriptionId) {
    throw new Error("Missing gateway subscription reference");
  }

  const atCycleEnd = params.cancelAtCycleEnd ?? true;
  const client = getRazorpayClient();
  await client.subscriptions.cancel(sub.razorpaySubscriptionId, atCycleEnd);

  const updated = await prisma.subscription.update({
    where: { id: sub.id },
    data: atCycleEnd
      ? { cancelAtCycleEnd: true, cancelledAt: new Date() }
      : { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date(), endedAt: new Date() },
  });

  await logAuditEvent({
    actorId: params.userId,
    action: "SUBSCRIPTION_CANCELLED",
    targetType: "Subscription",
    targetId: sub.id,
    metadata: { cancelAtCycleEnd: atCycleEnd },
  });

  return updated;
}

export async function processRazorpayWebhook(params: {
  rawBody: string;
  signatureHeader: string | null;
  eventIdHeader: string | null;
  webhookSecret?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; statusCode: number; message: string }> {
  const signatureValid = verifyRazorpayWebhookSignature({
    rawBody: params.rawBody,
    signatureHeader: params.signatureHeader,
    webhookSecret: params.webhookSecret,
  });

  let parsedPayload: Record<string, unknown>;
  try {
    parsedPayload = JSON.parse(params.rawBody) as Record<string, unknown>;
  } catch {
    return { ok: false, statusCode: 400, message: "Malformed JSON payload" };
  }

  const eventType = String(parsedPayload.event || "unknown");
  const externalEventId = params.eventIdHeader?.trim() || `hash_${sha256Hex(params.rawBody)}`;

  if (!signatureValid) {
    await prisma.webhookEvent
      .create({
        data: {
          provider: "RAZORPAY",
          externalEventId: `invalid_${externalEventId}_${Date.now()}`,
          eventType,
          signatureValid: false,
          status: "FAILED",
          errorMessage: "Invalid webhook signature",
          payload: parsedPayload as Prisma.InputJsonValue,
        },
      })
      .catch(() => {});
    return { ok: false, statusCode: 400, message: "Invalid webhook signature" };
  }

  // Idempotency check
  const existing = await prisma.webhookEvent.findUnique({
    where: { externalEventId },
  });
  if (existing) {
    return { ok: true, duplicate: true, statusCode: 200, message: "Duplicate event ignored" };
  }

  const eventRecord = await prisma.webhookEvent.create({
    data: {
      provider: "RAZORPAY",
      externalEventId,
      eventType,
      signatureValid: true,
      status: "RECEIVED",
      payload: parsedPayload as Prisma.InputJsonValue,
    },
  });

  try {
    const payloadObj = (parsedPayload.payload || {}) as Record<string, unknown>;
    const subEntity = (payloadObj.subscription as { entity?: Record<string, unknown> } | undefined)?.entity;
    const payEntity = (payloadObj.payment as { entity?: Record<string, unknown> } | undefined)?.entity;

    const rzpSubId = subEntity?.id ? String(subEntity.id) : null;
    const dbSub = rzpSubId
      ? await prisma.subscription.findUnique({ where: { razorpaySubscriptionId: rzpSubId } })
      : null;

    if (dbSub && subEntity) {
      const periodStart = subEntity.current_start
        ? new Date(Number(subEntity.current_start) * 1000)
        : dbSub.currentPeriodStart;
      const periodEnd = subEntity.current_end
        ? new Date(Number(subEntity.current_end) * 1000)
        : dbSub.currentPeriodEnd;

      switch (eventType) {
        case "subscription.authenticated":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: {
              status:
                dbSub.status === SubscriptionStatus.ACTIVE
                  ? SubscriptionStatus.ACTIVE
                  : SubscriptionStatus.PENDING,
              currentPeriodStart: periodStart,
              currentPeriodEnd: periodEnd,
            },
          });
          break;

        case "subscription.activated":
        case "subscription.charged":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: {
              status: SubscriptionStatus.ACTIVE,
              currentPeriodStart: periodStart,
              currentPeriodEnd: periodEnd,
              lastPaymentStatus: "captured",
            },
          });
          break;

        case "subscription.pending":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: { status: SubscriptionStatus.PENDING },
          });
          break;

        case "subscription.halted":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: { status: SubscriptionStatus.HALTED },
          });
          break;

        case "subscription.cancelled":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: {
              status: SubscriptionStatus.CANCELLED,
              cancelledAt: dbSub.cancelledAt ?? new Date(),
              currentPeriodEnd: periodEnd,
            },
          });
          break;

        case "subscription.completed":
        case "subscription.expired":
          await prisma.subscription.update({
            where: { id: dbSub.id },
            data: {
              status: SubscriptionStatus.EXPIRED,
              endedAt: new Date(),
            },
          });
          break;
      }
    }

    if (payEntity && payEntity.id) {
      const razorpayPaymentId = String(payEntity.id);
      const paymentStatusRaw = String(payEntity.status || "").toLowerCase();
      const targetUserId = dbSub?.userId;

      if (targetUserId) {
        if (eventType === "payment.failed" || paymentStatusRaw === "failed") {
          await prisma.payment.upsert({
            where: { razorpayPaymentId },
            update: {
              status: PaymentStatus.FAILED,
              failureReason: payEntity.error_description
                ? String(payEntity.error_description)
                : "Payment failed",
            },
            create: {
              userId: targetUserId,
              subscriptionId: dbSub?.id ?? null,
              razorpayPaymentId,
              razorpayOrderId: payEntity.order_id ? String(payEntity.order_id) : null,
              razorpayInvoiceId: payEntity.invoice_id ? String(payEntity.invoice_id) : null,
              amountPaise: Number(payEntity.amount) || 199900,
              currency: String(payEntity.currency || "INR"),
              gateway: "RAZORPAY",
              method: payEntity.method ? String(payEntity.method) : null,
              status: PaymentStatus.FAILED,
              failureReason: payEntity.error_description
                ? String(payEntity.error_description)
                : "Payment failed",
            },
          });

          if (dbSub && dbSub.status !== SubscriptionStatus.ACTIVE) {
            await prisma.subscription.update({
              where: { id: dbSub.id },
              data: {
                status: SubscriptionStatus.PAYMENT_FAILED,
                lastPaymentStatus: "failed",
              },
            });
          }
        } else if (
          eventType === "subscription.charged" ||
          eventType === "payment.captured" ||
          paymentStatusRaw === "captured"
        ) {
          await prisma.payment.upsert({
            where: { razorpayPaymentId },
            update: {
              status: PaymentStatus.CAPTURED,
              method: payEntity.method ? String(payEntity.method) : null,
              paidAt: new Date(),
            },
            create: {
              userId: targetUserId,
              subscriptionId: dbSub?.id ?? null,
              razorpayPaymentId,
              razorpayOrderId: payEntity.order_id ? String(payEntity.order_id) : null,
              razorpayInvoiceId: payEntity.invoice_id ? String(payEntity.invoice_id) : null,
              amountPaise: Number(payEntity.amount) || 199900,
              currency: String(payEntity.currency || "INR"),
              gateway: "RAZORPAY",
              method: payEntity.method ? String(payEntity.method) : null,
              status: PaymentStatus.CAPTURED,
              paidAt: new Date(),
            },
          });
        }
      }
    }

    await prisma.webhookEvent.update({
      where: { id: eventRecord.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });

    return { ok: true, statusCode: 200, message: "Processed" };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Webhook processing error";
    await prisma.webhookEvent.update({
      where: { id: eventRecord.id },
      data: { status: "FAILED", errorMessage: errMsg },
    });
    return { ok: false, statusCode: 500, message: errMsg };
  }
}
