import { RoleName } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";

export class DistrictAccessError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function resolveAuthorizedDistrictVersion(
  slug: string,
  previewVersionId: string | null
) {
  const user = await requireUser();
  const isAdmin = user.roleCode === RoleName.ADMIN || user.roleCode === RoleName.SUPER_ADMIN;

  if (!isAdmin) {
    const access = await getUserSubscriptionAccess(user.id);
    if (!access.hasAccess) {
      throw new DistrictAccessError(
        "Active Landslide Map Premium subscription required to access hazard overlays.",
        403
      );
    }
  }

  const district = await prisma.district.findUnique({
    where: { slug },
    include: {
      datasets: {
        where: { isPrimary: true },
        take: 1,
      },
    },
  });

  if (!district) {
    throw new DistrictAccessError("District not found", 404);
  }

  let version;
  if (previewVersionId && isAdmin) {
    version = await prisma.mapVersion.findFirst({
      where: {
        id: previewVersionId,
        dataset: { districtId: district.id },
      },
      include: { geojsonFile: true, dataset: true },
    });
  } else {
    if (!district.isPublished) {
      throw new DistrictAccessError(
        slug === "alappuzha"
          ? "Alappuzha does not have a landslide hazard map; the entire district is in the Green Zone."
          : "No published landslide hazard dataset is available for this district yet.",
        404
      );
    }
    const primaryDataset = district.datasets[0];
    if (!primaryDataset) {
      throw new DistrictAccessError("Dataset missing", 404);
    }
    version = await prisma.mapVersion.findFirst({
      where: { datasetId: primaryDataset.id, status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      include: { geojsonFile: true, dataset: true },
    });
  }

  if (!version || !version.geojsonFile) {
    throw new DistrictAccessError("Processed GeoJSON dataset not available", 404);
  }

  return { district, version };
}
