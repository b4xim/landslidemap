import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";

export async function GET() {
  try {
    await requireAdmin();

    const districts = await prisma.district.findMany({
      orderBy: { displayOrder: "asc" },
      include: {
        datasets: {
          orderBy: { createdAt: "asc" },
          include: {
            versions: {
              orderBy: { versionNumber: "desc" },
              include: {
                kmlFile: {
                  select: { id: true, originalFilename: true, sizeBytes: true, sha256: true, createdAt: true },
                },
                geojsonFile: {
                  select: { id: true, sizeBytes: true },
                },
                createdBy: { select: { email: true } },
                publishedBy: { select: { email: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ districts });
  } catch (err) {
    return handleApiError(err);
  }
}
