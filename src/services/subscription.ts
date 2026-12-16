import { ManualGrantStatus, RoleName, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface SubscriptionAccessSummary {
  hasAccess: boolean;
  accessSource: "RAZORPAY_ACTIVE" | "RAZORPAY_PAID_THROUGH" | "MANUAL_GRANT" | "ADMIN_ROLE" | "NONE";
  statusLabel: string;
  expiresAt: Date | null;
  activeSubscriptionId: string | null;
  razorpaySubscriptionId: string | null;
  activeGrantId: string | null;
  cancelAtCycleEnd: boolean;
}

/**
 * Pure entitlement evaluation helper for unit testing and server-side checks.
 * Explicit Razorpay lifecycle rules:
 * - ACTIVE -> access granted (if currentPeriodEnd is null or in future)
 * - CANCELLED -> access retained ONLY until currentPeriodEnd (paid-through period)
 * - PENDING / HALTED / EXPIRED / PAYMENT_FAILED / CREATED -> no protected map access
 * - ManualSubscriptionGrant -> ACTIVE, not revoked, expiresAt > now -> access granted
 */
export function evaluateEntitlement(params: {
  roleCode: RoleName;
  userStatus: string;
  subscriptions: Array<{
    id: string;
    razorpaySubscriptionId: string | null;
    status: SubscriptionStatus;
    currentPeriodEnd: Date | null;
    cancelAtCycleEnd: boolean;
  }>;
  manualGrants: Array<{
    id: string;
    status: ManualGrantStatus;
    expiresAt: Date;
    revokedAt: Date | null;
  }>;
  now?: Date;
}): SubscriptionAccessSummary {
  const now = params.now ?? new Date();

  if (params.userStatus === "SUSPENDED") {
    return {
      hasAccess: false,
      accessSource: "NONE",
      statusLabel: "SUSPENDED",
      expiresAt: null,
      activeSubscriptionId: null,
      razorpaySubscriptionId: null,
      activeGrantId: null,
      cancelAtCycleEnd: false,
    };
  }

  // Active Razorpay subscription
  const activeSub = params.subscriptions.find(
    (s) =>
      s.status === SubscriptionStatus.ACTIVE &&
      (!s.currentPeriodEnd || s.currentPeriodEnd.getTime() > now.getTime())
  );

  if (activeSub) {
    return {
      hasAccess: true,
      accessSource: "RAZORPAY_ACTIVE",
      statusLabel: activeSub.cancelAtCycleEnd ? "CANCEL_SCHEDULED" : "ACTIVE",
      expiresAt: activeSub.currentPeriodEnd,
      activeSubscriptionId: activeSub.id,
      razorpaySubscriptionId: activeSub.razorpaySubscriptionId,
      activeGrantId: null,
      cancelAtCycleEnd: activeSub.cancelAtCycleEnd,
    };
  }

  // Cancelled Razorpay subscription still within confirmed paid-through period
  const paidThroughSub = params.subscriptions.find(
    (s) =>
      s.status === SubscriptionStatus.CANCELLED &&
      s.currentPeriodEnd !== null &&
      s.currentPeriodEnd.getTime() > now.getTime()
  );

  if (paidThroughSub) {
    return {
      hasAccess: true,
      accessSource: "RAZORPAY_PAID_THROUGH",
      statusLabel: "CANCELLED_PAID_THROUGH",
      expiresAt: paidThroughSub.currentPeriodEnd,
      activeSubscriptionId: paidThroughSub.id,
      razorpaySubscriptionId: paidThroughSub.razorpaySubscriptionId,
      activeGrantId: null,
      cancelAtCycleEnd: true,
    };
  }

  // Active manual grant (separate from Razorpay)
  const activeGrant = params.manualGrants
    .filter(
      (g) =>
        g.status === ManualGrantStatus.ACTIVE &&
        g.revokedAt === null &&
        g.expiresAt.getTime() > now.getTime()
    )
    .sort((a, b) => b.expiresAt.getTime() - a.expiresAt.getTime())[0];

  if (activeGrant) {
    return {
      hasAccess: true,
      accessSource: "MANUAL_GRANT",
      statusLabel: "MANUAL_ACTIVE",
      expiresAt: activeGrant.expiresAt,
      activeSubscriptionId: null,
      razorpaySubscriptionId: null,
      activeGrantId: activeGrant.id,
      cancelAtCycleEnd: false,
    };
  }

  // Admin & Super Admin can preview/verify platform maps
  if (params.roleCode === RoleName.ADMIN || params.roleCode === RoleName.SUPER_ADMIN) {
    return {
      hasAccess: true,
      accessSource: "ADMIN_ROLE",
      statusLabel: "ADMIN_ACCESS",
      expiresAt: null,
      activeSubscriptionId: null,
      razorpaySubscriptionId: null,
      activeGrantId: null,
      cancelAtCycleEnd: false,
    };
  }

  const latestSub = params.subscriptions[0];
  return {
    hasAccess: false,
    accessSource: "NONE",
    statusLabel: latestSub ? latestSub.status : "INACTIVE",
    expiresAt: latestSub?.currentPeriodEnd ?? null,
    activeSubscriptionId: latestSub?.id ?? null,
    razorpaySubscriptionId: latestSub?.razorpaySubscriptionId ?? null,
    activeGrantId: null,
    cancelAtCycleEnd: latestSub?.cancelAtCycleEnd ?? false,
  };
}

export async function getUserSubscriptionAccess(userId: string): Promise<SubscriptionAccessSummary> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      roleCode: true,
      status: true,
      subscriptions: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          razorpaySubscriptionId: true,
          status: true,
          currentPeriodEnd: true,
          cancelAtCycleEnd: true,
        },
      },
      manualGrants: {
        orderBy: { expiresAt: "desc" },
        select: {
          id: true,
          status: true,
          expiresAt: true,
          revokedAt: true,
        },
      },
    },
  });

  if (!user) {
    return {
      hasAccess: false,
      accessSource: "NONE",
      statusLabel: "INACTIVE",
      expiresAt: null,
      activeSubscriptionId: null,
      razorpaySubscriptionId: null,
      activeGrantId: null,
      cancelAtCycleEnd: false,
    };
  }

  return evaluateEntitlement({
    roleCode: user.roleCode,
    userStatus: user.status,
    subscriptions: user.subscriptions,
    manualGrants: user.manualGrants,
  });
}
