import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";

export async function GET() {
  try {
    const user = await requireUser();
    const [access, subscriptions, manualGrants, payments, plan] = await Promise.all([
      getUserSubscriptionAccess(user.id),
      prisma.subscription.findMany({
        where: { userId: user.id },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.manualSubscriptionGrant.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.subscriptionPlan.findFirst({
        where: { code: "landslide-map-premium", isActive: true },
      }),
    ]);

    return NextResponse.json({
      access,
      subscriptions,
      manualGrants,
      payments,
      plan,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
