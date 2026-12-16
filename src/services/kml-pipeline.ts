import { FilePurpose, JobSourceType, JobStatus, MapVersionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { convertKmlToGeoJson } from "@/services/kml-processor";
import { deletePrivateFileIfUnused, readPrivateFile, savePrivateFile } from "@/services/storage";
import { logAuditEvent } from "@/services/audit";

export async function createMapVersionFromKml(params: {
  districtId: string;
  originalFilename: string;
  kmlBuffer: Buffer;
  title?: string;
  description?: string;
  sourceAttribution?: string;
  publicationDate?: Date | null;
  notes?: string;
  createdById?: string | null;
  sourceType: JobSourceType;
  sourcePath?: string | null;
  processImmediately?: boolean;
}) {
  const district = await prisma.district.findUnique({ where: { id: params.districtId } });
  if (!district) {
    throw new Error("District not found");
  }

  // Ensure primary dataset exists for this district (extensible to multiple datasets later)
  let dataset = await prisma.mapDataset.findFirst({
    where: { districtId: district.id, isPrimary: true },
  });

  if (!dataset) {
    dataset = await prisma.mapDataset.create({
      data: {
        districtId: district.id,
        title: params.title?.trim() || `${district.name} Landslide Hazard Map`,
        description: params.description?.trim() || null,
        sourceAttribution: params.sourceAttribution?.trim() || null,
        isPrimary: true,
      },
    });
  } else if (params.title || params.description || params.sourceAttribution) {
    dataset = await prisma.mapDataset.update({
      where: { id: dataset.id },
      data: {
        title: params.title?.trim() || dataset.title,
        description: params.description?.trim() ?? dataset.description,
        sourceAttribution: params.sourceAttribution?.trim() ?? dataset.sourceAttribution,
      },
    });
  }

  const latestVersion = await prisma.mapVersion.findFirst({
    where: { datasetId: dataset.id },
    orderBy: { versionNumber: "desc" },
    select: { versionNumber: true },
  });

  const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

  // Store original KML privately and immutably
  const kmlStoredFile = await savePrivateFile({
    subdir: `raw-kml/${district.slug}`,
    originalFilename: params.originalFilename,
    mimeType: "application/vnd.google-earth.kml+xml",
    purpose: FilePurpose.RAW_KML,
    content: params.kmlBuffer,
  });

  const version = await prisma.mapVersion.create({
    data: {
      datasetId: dataset.id,
      versionNumber: nextVersionNumber,
      status: MapVersionStatus.UPLOADED,
      sourceInfo: params.sourceAttribution?.trim() || null,
      notes: params.notes?.trim() || null,
      publicationDate: params.publicationDate ?? null,
      createdById: params.createdById ?? null,
      kmlFileId: kmlStoredFile.id,
    },
  });

  const job = await prisma.processingJob.create({
    data: {
      versionId: version.id,
      sourceType: params.sourceType,
      sourcePath: params.sourcePath ?? null,
      status: JobStatus.QUEUED,
    },
  });

  await logAuditEvent({
    actorId: params.createdById ?? null,
    action: nextVersionNumber > 1 ? "KML_VERSION_UPLOADED" : "KML_UPLOADED",
    targetType: "MapVersion",
    targetId: version.id,
    metadata: {
      district: district.slug,
      versionNumber: nextVersionNumber,
      filename: params.originalFilename,
      sourceType: params.sourceType,
    },
  });

  if (params.processImmediately !== false) {
    return processMapVersionJob(job.id);
  }

  return { versionId: version.id, jobId: job.id, status: MapVersionStatus.UPLOADED };
}

export async function processMapVersionJob(jobId: string) {
  const job = await prisma.processingJob.findUnique({
    where: { id: jobId },
    include: {
      version: {
        include: {
          kmlFile: true,
          dataset: { include: { district: true } },
        },
      },
    },
  });

  if (!job) {
    throw new Error("Processing job not found");
  }

  await prisma.$transaction([
    prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.RUNNING,
        startedAt: new Date(),
        attempts: { increment: 1 },
      },
    }),
    prisma.mapVersion.update({
      where: { id: job.versionId },
      data: { status: MapVersionStatus.PROCESSING, processingError: null },
    }),
  ]);

  try {
    const kmlBuffer = await readPrivateFile(job.version.kmlFile.storageKey);
    const kmlText = kmlBuffer.toString("utf-8");
    const slug = job.version.dataset.district.slug;
    const { geojson, report } = convertKmlToGeoJson(
      kmlText,
      slug === "idukki" ? { skipSimplification: true } : undefined
    );

    const vNum = job.version.versionNumber;

    const geojsonFile = await savePrivateFile({
      subdir: `geojson/${slug}`,
      originalFilename: `${slug}-v${vNum}.geojson`,
      mimeType: "application/geo+json",
      purpose: FilePurpose.PROCESSED_GEOJSON,
      content: JSON.stringify(geojson),
    });

    const reportFile = await savePrivateFile({
      subdir: `reports/${slug}`,
      originalFilename: `${slug}-v${vNum}-report.json`,
      mimeType: "application/json",
      purpose: FilePurpose.PROCESSING_REPORT,
      content: JSON.stringify(report, null, 2),
    });

    const [minLng, minLat, maxLng, maxLat] = report.bbox ?? [null, null, null, null];

    await prisma.$transaction([
      prisma.mapVersion.update({
        where: { id: job.versionId },
        data: {
          status: MapVersionStatus.READY_PREVIEW,
          featureCount: report.featureCount,
          bboxMinLng: minLng,
          bboxMinLat: minLat,
          bboxMaxLng: maxLng,
          bboxMaxLat: maxLat,
          attributeKeys: report.attributeKeys,
          distinctValues: report.distinctValues as Prisma.InputJsonValue,
          simplification: report.simplified,
          geojsonFileId: geojsonFile.id,
          reportFileId: reportFile.id,
          processingError: null,
        },
      }),
      prisma.processingJob.update({
        where: { id: job.id },
        data: {
          status: JobStatus.COMPLETED,
          finishedAt: new Date(),
          error: null,
        },
      }),
    ]);

    return {
      versionId: job.versionId,
      jobId: job.id,
      status: MapVersionStatus.READY_PREVIEW,
      report,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown KML processing error";

    await prisma.$transaction([
      prisma.mapVersion.update({
        where: { id: job.versionId },
        data: {
          status: MapVersionStatus.FAILED,
          processingError: message,
        },
      }),
      prisma.processingJob.update({
        where: { id: job.id },
        data: {
          status: JobStatus.FAILED,
          finishedAt: new Date(),
          error: message,
        },
      }),
    ]);

    return {
      versionId: job.versionId,
      jobId: job.id,
      status: MapVersionStatus.FAILED,
      error: message,
    };
  }
}

export async function publishMapVersion(params: {
  versionId: string;
  actorId: string;
  confirmOverwrite: boolean;
  ipAddress?: string | null;
}) {
  const version = await prisma.mapVersion.findUnique({
    where: { id: params.versionId },
    include: {
      dataset: { include: { district: true } },
    },
  });

  if (!version) {
    throw new Error("Map version not found");
  }
  if (version.status !== MapVersionStatus.READY_PREVIEW && version.status !== MapVersionStatus.ARCHIVED) {
    throw new Error("Only processed preview or archived versions can be published");
  }
  if (!version.geojsonFileId) {
    throw new Error("Processed GeoJSON file is missing for this version");
  }

  const existingPublished = await prisma.mapVersion.findFirst({
    where: {
      datasetId: version.datasetId,
      status: MapVersionStatus.PUBLISHED,
      id: { not: version.id },
    },
  });

  if (existingPublished && !params.confirmOverwrite) {
    throw new Error("CONFIRM_OVERWRITE_REQUIRED");
  }

  await prisma.$transaction(async (tx) => {
    if (existingPublished) {
      await tx.mapVersion.update({
        where: { id: existingPublished.id },
        data: { status: MapVersionStatus.ARCHIVED },
      });
    }

    await tx.mapVersion.update({
      where: { id: version.id },
      data: {
        status: MapVersionStatus.PUBLISHED,
        publishedAt: new Date(),
        publishedById: params.actorId,
        publicationDate: version.publicationDate ?? new Date(),
      },
    });

    await tx.mapDataset.update({
      where: { id: version.datasetId },
      data: { publishedVersionId: version.id },
    });

    await tx.district.update({
      where: { id: version.dataset.districtId },
      data: {
        isPublished: true,
        activeDatasetId: version.datasetId,
      },
    });
  });

  await logAuditEvent({
    actorId: params.actorId,
    action: existingPublished ? "MAP_VERSION_REPLACED" : "MAP_VERSION_PUBLISHED",
    targetType: "MapVersion",
    targetId: version.id,
    metadata: {
      district: version.dataset.district.slug,
      versionNumber: version.versionNumber,
      previousPublishedVersionId: existingPublished?.id ?? null,
    },
    ipAddress: params.ipAddress,
  });
}

export async function unpublishDistrictMap(params: {
  districtId: string;
  actorId: string;
  ipAddress?: string | null;
}) {
  const district = await prisma.district.findUnique({ where: { id: params.districtId } });
  if (!district) throw new Error("District not found");

  await prisma.$transaction(async (tx) => {
    await tx.mapVersion.updateMany({
      where: {
        dataset: { districtId: district.id },
        status: MapVersionStatus.PUBLISHED,
      },
      data: { status: MapVersionStatus.ARCHIVED },
    });

    await tx.mapDataset.updateMany({
      where: { districtId: district.id },
      data: { publishedVersionId: null },
    });

    await tx.district.update({
      where: { id: district.id },
      data: { isPublished: false },
    });
  });

  await logAuditEvent({
    actorId: params.actorId,
    action: "MAP_UNPUBLISHED",
    targetType: "District",
    targetId: district.id,
    metadata: { district: district.slug },
    ipAddress: params.ipAddress,
  });
}

export async function deleteMapVersion(params: {
  versionId: string;
  actorId: string;
  ipAddress?: string | null;
}) {
  const version = await prisma.mapVersion.findUnique({
    where: { id: params.versionId },
    include: { dataset: { include: { district: true } } },
  });

  if (!version) throw new Error("Map version not found");
  if (version.status === MapVersionStatus.PUBLISHED) {
    throw new Error("Cannot delete a currently published version. Unpublish or rollback first.");
  }

  const fileIds = [version.kmlFileId, version.geojsonFileId, version.reportFileId].filter(
    (id): id is string => Boolean(id)
  );

  await prisma.mapVersion.delete({ where: { id: version.id } });

  for (const fileId of fileIds) {
    await deletePrivateFileIfUnused(fileId);
  }

  await logAuditEvent({
    actorId: params.actorId,
    action: "MAP_VERSION_DELETED",
    targetType: "MapVersion",
    targetId: version.id,
    metadata: {
      district: version.dataset.district.slug,
      versionNumber: version.versionNumber,
    },
    ipAddress: params.ipAddress,
  });
}
