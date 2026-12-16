import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin();
    const action = req.nextUrl.searchParams.get("action")?.trim() || "";

    const logs = await prisma.auditLog.findMany({
      where: action ? { action: { contains: action, mode: "insensitive" } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        actor: {
          select: { email: true, roleCode: true, profile: { select: { fullName: true } } },
        },
      },
    });

    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
