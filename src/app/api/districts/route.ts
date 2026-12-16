import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const districts = await prisma.district.findMany({
    orderBy: { displayOrder: "asc" },
    include: {
      datasets: {
        where: { isPrimary: true },
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { publishedAt: "desc" },
            take: 1,
            select: {
              id: true,
              versionNumber: true,
              publicationDate: true,
              publishedAt: true,
              featureCount: true,
              bboxMinLng: true,
              bboxMinLat: true,
              bboxMaxLng: true,
              bboxMaxLat: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({
    districts: districts.map((d) => {
      const ds = d.datasets[0];
      const ver = ds?.versions[0];
      return {
        id: d.id,
        name: d.name,
        slug: d.slug,
        code: d.code,
        centerLat: d.centerLat,
        centerLng: d.centerLng,
        defaultZoom: d.defaultZoom,
        isPublished: d.isPublished,
        datasetTitle: ds?.title ?? null,
        sourceAttribution: ds?.sourceAttribution ?? null,
        publishedVersion: ver ?? null,
      };
    }),
  });
}
