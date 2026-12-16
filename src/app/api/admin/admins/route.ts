import { NextRequest, NextResponse } from "next/server";
import { RoleName, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { logAuditEvent } from "@/services/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    await requireSuperAdmin();
    const admins = await prisma.user.findMany({
      where: { roleCode: { in: [RoleName.ADMIN, RoleName.SUPER_ADMIN] } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        roleCode: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        profile: { select: { fullName: true } },
      },
    });
    return NextResponse.json({ admins });
  } catch (err) {
    return handleApiError(err);
  }
}

const createAdminSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(10).max(128),
  roleCode: z.enum(["ADMIN", "SUPER_ADMIN"]).default("ADMIN"),
});

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const superAdmin = await requireSuperAdmin();
    const body = await req.json();
    const parsed = createAdminSchema.parse(body);

    const existing = await prisma.user.findUnique({ where: { email: parsed.email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const created = await prisma.user.create({
      data: {
        email: parsed.email,
        passwordHash: await hashPassword(parsed.password),
        roleCode: parsed.roleCode,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: { create: { fullName: parsed.fullName } },
      },
      select: {
        id: true,
        email: true,
        roleCode: true,
        status: true,
        createdAt: true,
        profile: { select: { fullName: true } },
      },
    });

    await logAuditEvent({
      actorId: superAdmin.id,
      action: "ADMIN_USER_CREATED",
      targetType: "User",
      targetId: created.id,
      metadata: { email: created.email, roleCode: created.roleCode },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ admin: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const rolePatchSchema = z.object({
  userId: z.string().min(1).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  roleCode: z.enum(["USER", "ADMIN", "SUPER_ADMIN"]),
});

export async function PATCH(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const superAdmin = await requireSuperAdmin();
    const body = await req.json();
    const parsed = rolePatchSchema.parse(body);

    const target = parsed.userId
      ? await prisma.user.findUnique({ where: { id: parsed.userId } })
      : parsed.email
      ? await prisma.user.findUnique({ where: { email: parsed.email } })
      : null;

    if (!target) {
      return NextResponse.json({ error: "User account not found" }, { status: 404 });
    }

    if (target.id === superAdmin.id && parsed.roleCode !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Cannot demote your own SUPER_ADMIN role" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { roleCode: parsed.roleCode },
      select: { id: true, email: true, roleCode: true },
    });

    await logAuditEvent({
      actorId: superAdmin.id,
      action: "ADMIN_ROLE_CHANGED",
      targetType: "User",
      targetId: updated.id,
      metadata: { roleCode: updated.roleCode },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ admin: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
