import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";
import { enforceMaintenanceGate } from "@/lib/maintenance";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { MapViewer } from "@/components/map/MapViewer";
import { SubscribeInlineCard } from "@/components/map/SubscribeInlineCard";

export const dynamic = "force-dynamic";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string; previewVersionId?: string }>;
}) {
  await enforceMaintenanceGate();
  const user = await getCurrentUser();
  const sp = await searchParams;

  if (!user) {
    const nextUrl = sp.district ? `/map?district=${encodeURIComponent(sp.district)}` : "/map";
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  const access = await getUserSubscriptionAccess(user.id);
  const env = getEnv();

  if (!access.hasAccess) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f5f7fc] text-[#090d1a]">
        <PublicHeader variant="solid" />
        <main className="flex-1">
          <SubscribeInlineCard />
        </main>
      </div>
    );
  }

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
          },
        },
      },
    },
  });

  const mapped = districts.map((d) => {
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
      publishedVersion: ver
        ? {
            id: ver.id,
            versionNumber: ver.versionNumber,
            publicationDate: ver.publicationDate?.toISOString() ?? null,
            publishedAt: ver.publishedAt?.toISOString() ?? null,
            featureCount: ver.featureCount,
            bboxMinLng: ver.bboxMinLng,
            bboxMinLat: ver.bboxMinLat,
            bboxMaxLng: ver.bboxMaxLng,
            bboxMaxLat: ver.bboxMaxLat,
          }
        : null,
    };
  });

  const isAdmin = user.roleCode === "ADMIN" || user.roleCode === "SUPER_ADMIN";

  return (
    <div className="bg-orbit-hero flex min-h-screen flex-col text-white">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 pt-20 pb-4 sm:px-6 sm:pt-24 sm:pb-6 lg:px-8">
        <MapViewer
          googleMapsApiKey={env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
          initialDistricts={mapped}
          initialDistrictSlug={sp.district}
          previewVersionId={isAdmin ? sp.previewVersionId : undefined}
        />
      </main>
    </div>
  );
}
