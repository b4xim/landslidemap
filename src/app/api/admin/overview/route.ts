import { NextResponse } from "next/server";
import { ManualGrantStatus, PaymentStatus, RoleName, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";

export async function GET() {
  try {
    await requireAdmin();

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newRegistrations30d,
      activeRazorpaySubs,
      activeManualGrants,
      cancelledSubs,
      successfulPaymentsCount,
      failedPaymentsCount,
      recentTransactions,
      recentRegistrations,
      districts,
      allPayments,
      allUsers,
      allSubs,
    ] = await Promise.all([
      prisma.user.count({ where: { roleCode: RoleName.USER } }),
      prisma.user.count({
        where: { roleCode: RoleName.USER, createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.subscription.count({
        where: {
          status: SubscriptionStatus.ACTIVE,
          OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
        },
      }),
      prisma.manualSubscriptionGrant.count({
        where: {
          status: ManualGrantStatus.ACTIVE,
          revokedAt: null,
          expiresAt: { gt: now },
        },
      }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.CANCELLED } }),
      prisma.payment.count({ where: { status: PaymentStatus.CAPTURED } }),
      prisma.payment.count({ where: { status: PaymentStatus.FAILED } }),
      prisma.payment.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { email: true, profile: { select: { fullName: true } } } } },
      }),
      prisma.user.findMany({
        where: { roleCode: RoleName.USER },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          email: true,
          createdAt: true,
          status: true,
          profile: { select: { fullName: true } },
        },
      }),
      prisma.district.findMany({
        orderBy: { displayOrder: "asc" },
        select: { id: true, name: true, slug: true, isPublished: true },
      }),
      prisma.payment.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { amountPaise: true, status: true, createdAt: true },
      }),
      prisma.user.findMany({
        where: { roleCode: RoleName.USER, createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.subscription.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { status: true, createdAt: true, cancelledAt: true },
      }),
    ]);

    const activeSubscribers = activeRazorpaySubs + activeManualGrants;
    const inactiveUsers = Math.max(0, totalUsers - activeSubscribers);
    // MRR strictly from active recurring Razorpay subscriptions at ₹1,999
    const monthlyRecurringRevenueInr = activeRazorpaySubs * 1999;

    // Group last 6 months or daily series cleanly
    const dayMap = new Map<string, { date: string; revenueInr: number; registrations: number; activations: number; cancellations: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, { date: key, revenueInr: 0, registrations: 0, activations: 0, cancellations: 0 });
    }

    for (const p of allPayments) {
      const key = p.createdAt.toISOString().slice(0, 10);
      const entry = dayMap.get(key);
      if (entry && p.status === PaymentStatus.CAPTURED) {
        entry.revenueInr += Math.round(p.amountPaise / 100);
      }
    }
    for (const u of allUsers) {
      const key = u.createdAt.toISOString().slice(0, 10);
      const entry = dayMap.get(key);
      if (entry) entry.registrations += 1;
    }
    for (const s of allSubs) {
      const key = s.createdAt.toISOString().slice(0, 10);
      const entry = dayMap.get(key);
      if (entry && s.status === SubscriptionStatus.ACTIVE) entry.activations += 1;
      if (s.cancelledAt) {
        const cKey = s.cancelledAt.toISOString().slice(0, 10);
        const cEntry = dayMap.get(cKey);
        if (cEntry) cEntry.cancellations += 1;
      }
    }

    return NextResponse.json({
      metrics: {
        totalUsers,
        activeSubscribers,
        activeRazorpaySubs,
        activeManualGrants,
        inactiveUsers,
        newRegistrations30d,
        monthlyRecurringRevenueInr,
        successfulPaymentsCount,
        failedPaymentsCount,
        cancelledSubs,
        publishedDistrictsCount: districts.filter((d) => d.isPublished).length,
        totalDistrictsCount: districts.length,
      },
      series: Array.from(dayMap.values()),
      recentTransactions,
      recentRegistrations,
      districts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
