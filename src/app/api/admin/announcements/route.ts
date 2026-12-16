import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { announcementSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { logAuditEvent } from "@/services/audit";

export async function GET() {
  try {
    await requireSuperAdmin();
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ announcements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const body = await req.json();
    const id = body.id ? String(body.id) : null;
    const parsed = announcementSchema.parse(body);

    const announcement = id
      ? await prisma.announcement.update({
          where: { id },
          data: {
            ...parsed,
            publishedAt: parsed.isPublished ? new Date() : null,
          },
        })
      : await prisma.announcement.create({
          data: {
            ...parsed,
            publishedAt: parsed.isPublished ? new Date() : null,
          },
        });

    await logAuditEvent({
      actorId: admin.id,
      action: id ? "ANNOUNCEMENT_UPDATED" : "ANNOUNCEMENT_CREATED",
      targetType: "Announcement",
      targetId: announcement.id,
    });

    return NextResponse.json({ announcement }, { status: id ? 200 : 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.announcement.delete({ where: { id } });
    await logAuditEvent({
      actorId: admin.id,
      action: "ANNOUNCEMENT_DELETED",
      targetType: "Announcement",
      targetId: id,
    });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
