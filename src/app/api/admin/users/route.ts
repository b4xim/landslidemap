import { NextRequest, NextResponse } from "next/server";
import { ManualGrantStatus, SubscriptionStatus, UserStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";
import { evaluateEntitlement } from "@/services/subscription";
import {
  manualExtendSchema,
  manualGrantSchema,
  revokeGrantSchema,
  suspendUserSchema,
} from "@/lib/validation";
import { logAuditEvent } from "@/services/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const isSuperAdmin = admin.roleCode === "SUPER_ADMIN";
    const search = req.nextUrl.searchParams.get("q")?.trim() || "";
    const statusFilter = req.nextUrl.searchParams.get("status")?.trim() || "";

    const users = await prisma.user.findMany({
      where: {
        ...(isSuperAdmin ? {} : { roleCode: { not: "SUPER_ADMIN" } }),
        ...(search
          ? {
              OR: [
                { email: { contains: search, mode: "insensitive" } },
                { profile: { fullName: { contains: search, mode: "insensitive" } } },
              ],
            }
          : {}),
        ...(statusFilter === "ACTIVE" || statusFilter === "SUSPENDED"
          ? { status: statusFilter as UserStatus }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        subscriptions: { orderBy: { createdAt: "desc" } },
        manualGrants: { orderBy: { expiresAt: "desc" } },
        payments: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });

    const enriched = users.map((u) => {
      const entitlement = evaluateEntitlement({
        roleCode: u.roleCode,
        userStatus: u.status,
        subscriptions: u.subscriptions,
        manualGrants: u.manualGrants,
      });

      return {
        id: u.id,
        email: u.email,
        fullName: u.profile?.fullName ?? u.email,
        phone: u.profile?.phone ?? null,
        organization: u.profile?.organization ?? null,
        roleCode: u.roleCode,
        status: u.status,
        emailVerifiedAt: u.emailVerifiedAt,
        createdAt: u.createdAt,
        entitlement,
        latestPayment: u.payments[0] ?? null,
        manualGrants: u.manualGrants,
        subscriptions: u.subscriptions,
      };
    });

    return NextResponse.json({ users: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireAdmin();
    const ip = getClientIp(req.headers);
    const body = await req.json();
    const action = String(body.action || "");

    // Prevent delegated ADMINs from viewing/modifying SUPER_ADMIN accounts
    if (body.userId && admin.roleCode !== "SUPER_ADMIN") {
      const targetUserCheck = await prisma.user.findUnique({
        where: { id: String(body.userId) },
        select: { roleCode: true },
      });
      if (targetUserCheck?.roleCode === "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    if (action === "grant_manual") {
      const parsed = manualGrantSchema.parse(body);
      const target = await prisma.user.findUnique({ where: { id: parsed.userId } });
      if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

      const expiresAt = parsed.expiresAt
        ? new Date(parsed.expiresAt)
        : new Date(Date.now() + (parsed.durationDays ?? 30) * 24 * 60 * 60 * 1000);

      if (expiresAt.getTime() <= Date.now()) {
        return NextResponse.json({ error: "Expiry date must be in the future" }, { status: 400 });
      }

      const grant = await prisma.manualSubscriptionGrant.create({
        data: {
          userId: target.id,
          grantedById: admin.id,
          expiresAt,
          reason: parsed.reason,
          status: ManualGrantStatus.ACTIVE,
        },
      });

      await logAuditEvent({
        actorId: admin.id,
        action: "MANUAL_SUBSCRIPTION_GRANTED",
        targetType: "User",
        targetId: target.id,
        metadata: { grantId: grant.id, expiresAt: expiresAt.toISOString(), reason: parsed.reason },
        ipAddress: ip,
      });

      return NextResponse.json({ grant }, { status: 201 });
    }

    if (action === "extend_manual") {
      const targetUserId = String(body.userId || "");
      const parsed = manualExtendSchema.parse(body);

      const existingGrant = parsed.grantId
        ? await prisma.manualSubscriptionGrant.findUnique({ where: { id: parsed.grantId } })
        : await prisma.manualSubscriptionGrant.findFirst({
            where: { userId: targetUserId, status: ManualGrantStatus.ACTIVE },
            orderBy: { expiresAt: "desc" },
          });

      if (!existingGrant) {
        return NextResponse.json({ error: "No active manual grant found to extend" }, { status: 404 });
      }

      const baseTime = Math.max(existingGrant.expiresAt.getTime(), Date.now());
      const newExpiry = new Date(baseTime + parsed.extraDays * 24 * 60 * 60 * 1000);

      const updated = await prisma.manualSubscriptionGrant.update({
        where: { id: existingGrant.id },
        data: { expiresAt: newExpiry, status: ManualGrantStatus.ACTIVE },
      });

      await logAuditEvent({
        actorId: admin.id,
        action: "MANUAL_SUBSCRIPTION_EXTENDED",
        targetType: "User",
        targetId: existingGrant.userId,
        metadata: { grantId: updated.id, extraDays: parsed.extraDays, newExpiry: newExpiry.toISOString(), reason: parsed.reason },
        ipAddress: ip,
      });

      return NextResponse.json({ grant: updated });
    }

    if (action === "revoke_access") {
      const targetUserId = String(body.userId || "");
      const parsed = revokeGrantSchema.parse(body);

      const revokedGrants = await prisma.manualSubscriptionGrant.updateMany({
        where: { userId: targetUserId, status: ManualGrantStatus.ACTIVE },
        data: {
          status: ManualGrantStatus.REVOKED,
          revokedAt: new Date(),
          revokedById: admin.id,
          revokeReason: parsed.reason,
        },
      });

      const revokedSubs = await prisma.subscription.updateMany({
        where: {
          userId: targetUserId,
          status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PENDING] },
        },
        data: {
          status: SubscriptionStatus.CANCELLED,
          cancelledAt: new Date(),
          currentPeriodEnd: new Date(),
          endedAt: new Date(),
        },
      });

      await logAuditEvent({
        actorId: admin.id,
        action: "SUBSCRIPTION_ACCESS_REVOKED",
        targetType: "User",
        targetId: targetUserId,
        metadata: {
          reason: parsed.reason,
          manualGrantsRevoked: revokedGrants.count,
          subscriptionsRevoked: revokedSubs.count,
        },
        ipAddress: ip,
      });

      return NextResponse.json({
        revokedGrants: revokedGrants.count,
        revokedSubscriptions: revokedSubs.count,
      });
    }

    if (action === "set_status") {
      const targetUserId = String(body.userId || "");
      const parsed = suspendUserSchema.parse(body);
      if (targetUserId === admin.id && parsed.status === "SUSPENDED") {
        return NextResponse.json({ error: "Cannot suspend your own admin account" }, { status: 400 });
      }

      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: { status: parsed.status },
      });

      if (parsed.status === "SUSPENDED") {
        await prisma.session.deleteMany({ where: { userId: targetUserId } });
      }

      await logAuditEvent({
        actorId: admin.id,
        action: parsed.status === "SUSPENDED" ? "USER_SUSPENDED" : "USER_REACTIVATED",
        targetType: "User",
        targetId: targetUserId,
        metadata: { reason: parsed.reason ?? null },
        ipAddress: ip,
      });

      return NextResponse.json({ user: updated });
    }

    return NextResponse.json({ error: "Unsupported admin user action" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
