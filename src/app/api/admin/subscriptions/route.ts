import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";

export async function GET() {
  try {
    await requireAdmin();

    const [subscriptions, manualGrants] = await Promise.all([
      prisma.subscription.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { email: true, profile: { select: { fullName: true } } } },
          plan: true,
        },
      }),
      prisma.manualSubscriptionGrant.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { email: true, profile: { select: { fullName: true } } } },
          grantedBy: { select: { email: true } },
        },
      }),
    ]);

    return NextResponse.json({ subscriptions, manualGrants });
  } catch (err) {
    return handleApiError(err);
  }
}
