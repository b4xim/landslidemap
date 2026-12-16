import fs from "fs/promises";
import path from "path";
import { JobSourceType } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";
import { createMapVersionFromKml } from "@/services/kml-pipeline";
import { logAuditEvent } from "@/services/audit";

export interface FolderImportItemReport {
  filename: string;
  matchedDistrictSlug: string | null;
  status: "IMPORTED_PREVIEW" | "SKIPPED_DUPLICATE_HASH" | "ERROR" | "UNMATCHED";
  versionId?: string;
  featureCount?: number;
  message: string;
}

export interface FolderImportReport {
  directory: string;
  scannedFiles: number;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  items: FolderImportItemReport[];
}

/**
 * Scans the private server-side KML import directory (/srv/landslidemap/imports/ in production).
 * Supports matching by `<district-slug>.kml` or explicit `manifest.json` mapping `{ "filename.kml": "district-slug" }`.
 * Never auto-publishes or overwrites published maps silently; imported versions enter READY_PREVIEW.
 */
export async function runBulkFolderImport(options?: {
  actorId?: string | null;
  explicitMapping?: Record<string, string>;
  forceDuplicateHash?: boolean;
  directoryOverride?: string;
}): Promise<FolderImportReport> {
  const env = getEnv();
  const importDir = options?.directoryOverride
    ? path.resolve(options.directoryOverride)
    : env.KML_IMPORT_DIRECTORY_ABS;

  await fs.mkdir(importDir, { recursive: true });

  const entries = await fs.readdir(importDir, { withFileTypes: true });
  const kmlFiles = entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".kml"))
    .map((e) => e.name)
    .sort();

  // Optional manifest.json in importDir
  let manifestMapping: Record<string, string> = {};
  const manifestPath = path.join(importDir, "manifest.json");
  try {
    const rawManifest = await fs.readFile(manifestPath, "utf-8");
    const parsed = JSON.parse(rawManifest) as Record<string, string>;
    if (parsed && typeof parsed === "object") {
      manifestMapping = parsed;
    }
  } catch {
    // No manifest.json present
  }

  const combinedMapping: Record<string, string> = {
    ...manifestMapping,
    ...(options?.explicitMapping ?? {}),
  };

  const districts = await prisma.district.findMany();
  const bySlug = new Map(districts.map((d) => [d.slug.toLowerCase(), d]));
  const byName = new Map(districts.map((d) => [d.name.toLowerCase(), d]));

  // Detect duplicate files targeting the same district in a single scan
  const resolvedTargets = new Map<string, string[]>();
  const fileDistrictMap = new Map<string, (typeof districts)[number] | null>();

  for (const filename of kmlFiles) {
    const explicitSlug = combinedMapping[filename]?.toLowerCase().trim();
    const baseName = path.basename(filename, path.extname(filename)).toLowerCase().trim();
    const normalizedBase = baseName.replace(/[\s_]+/g, "-");
    const prefixToken = normalizedBase.split("-")[0] || "";

    const district =
      (explicitSlug ? bySlug.get(explicitSlug) || byName.get(explicitSlug) : undefined) ||
      bySlug.get(normalizedBase) ||
      byName.get(baseName) ||
      bySlug.get(prefixToken) ||
      null;

    fileDistrictMap.set(filename, district);
    if (district) {
      const list = resolvedTargets.get(district.slug) ?? [];
      list.push(filename);
      resolvedTargets.set(district.slug, list);
    }
  }

  const items: FolderImportItemReport[] = [];
  let importedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const filename of kmlFiles) {
    const district = fileDistrictMap.get(filename) ?? null;
    if (!district) {
      errorCount++;
      items.push({
        filename,
        matchedDistrictSlug: null,
        status: "UNMATCHED",
        message: "Filename did not match any Kerala district slug or manifest.json mapping.",
      });
      continue;
    }

    const duplicates = resolvedTargets.get(district.slug) ?? [];
    if (duplicates.length > 1) {
      errorCount++;
      items.push({
        filename,
        matchedDistrictSlug: district.slug,
        status: "ERROR",
        message: `Duplicate files target district "${district.name}": ${duplicates.join(", ")}. Resolve ambiguity before importing.`,
      });
      continue;
    }

    const fullPath = path.join(importDir, filename);
    try {
      const buffer = await fs.readFile(fullPath);
      const fileHash = sha256Hex(buffer);

      if (!options?.forceDuplicateHash) {
        const existingSameHash = await prisma.mapVersion.findFirst({
          where: {
            dataset: { districtId: district.id },
            kmlFile: { sha256: fileHash },
            status: { not: "FAILED" },
          },
        });

        if (existingSameHash) {
          skippedCount++;
          items.push({
            filename,
            matchedDistrictSlug: district.slug,
            status: "SKIPPED_DUPLICATE_HASH",
            versionId: existingSameHash.id,
            message: `Skipped: identical KML file already registered as version v${existingSameHash.versionNumber}.`,
          });
          continue;
        }
      }

      const result = await createMapVersionFromKml({
        districtId: district.id,
        originalFilename: filename,
        kmlBuffer: buffer,
        createdById: options?.actorId ?? null,
        sourceType: JobSourceType.FOLDER_IMPORT,
        sourcePath: fullPath,
        processImmediately: true,
      });

      if (result.status === "FAILED") {
        errorCount++;
        items.push({
          filename,
          matchedDistrictSlug: district.slug,
          status: "ERROR",
          versionId: result.versionId,
          message: "error" in result && result.error ? result.error : "KML processing failed",
        });
      } else {
        importedCount++;
        items.push({
          filename,
          matchedDistrictSlug: district.slug,
          status: "IMPORTED_PREVIEW",
          versionId: result.versionId,
          featureCount: "report" in result ? result.report?.featureCount : undefined,
          message: "Processed into READY_PREVIEW. Original file preserved in import folder.",
        });
      }
    } catch (err) {
      errorCount++;
      items.push({
        filename,
        matchedDistrictSlug: district.slug,
        status: "ERROR",
        message: err instanceof Error ? err.message : "Failed to read or import KML file",
      });
    }
  }

  await logAuditEvent({
    actorId: options?.actorId ?? null,
    action: "BULK_KML_FOLDER_IMPORT",
    targetType: "FolderImport",
    targetId: importDir,
    metadata: {
      scannedFiles: kmlFiles.length,
      importedCount,
      skippedCount,
      errorCount,
    },
  });

  return {
    directory: importDir,
    scannedFiles: kmlFiles.length,
    importedCount,
    skippedCount,
    errorCount,
    items,
  };
}
