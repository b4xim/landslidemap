import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { logAuditEvent } from "@/services/audit";

export async function GET() {
  try {
    await requireSuperAdmin();
    const enquiries = await prisma.supportEnquiry.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { email: true } } },
    });
    return NextResponse.json({ enquiries });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]),
  adminNotes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const body = await req.json();
    const parsed = patchSchema.parse(body);

    const updated = await prisma.supportEnquiry.update({
      where: { id: parsed.id },
      data: {
        status: parsed.status,
        adminNotes: parsed.adminNotes ?? null,
      },
    });

    await logAuditEvent({
      actorId: admin.id,
      action: "SUPPORT_ENQUIRY_UPDATED",
      targetType: "SupportEnquiry",
      targetId: updated.id,
      metadata: { status: updated.status },
    });

    return NextResponse.json({ enquiry: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
