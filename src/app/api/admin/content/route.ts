import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contentSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { logAuditEvent } from "@/services/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    await requireSuperAdmin();
    const items = await prisma.content.findMany({
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { updatedAt: "desc" }],
    });
    return NextResponse.json({ items });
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
    const parsed = contentSchema.parse(body);

    const item = id
      ? await prisma.content.update({
          where: { id },
          data: {
            ...parsed,
            summary: parsed.summary ?? null,
            publishedAt: parsed.isPublished ? new Date() : null,
          },
        })
      : await prisma.content.create({
          data: {
            ...parsed,
            summary: parsed.summary ?? null,
            authorId: admin.id,
            publishedAt: parsed.isPublished ? new Date() : null,
          },
        });

    await logAuditEvent({
      actorId: admin.id,
      action: id ? "CONTENT_UPDATED" : "CONTENT_CREATED",
      targetType: "Content",
      targetId: item.id,
      metadata: { type: item.type, slug: item.slug, isPublished: item.isPublished },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ item }, { status: id ? 200 : 201 });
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

    await prisma.content.delete({ where: { id } });
    await logAuditEvent({
      actorId: admin.id,
      action: "CONTENT_DELETED",
      targetType: "Content",
      targetId: id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
