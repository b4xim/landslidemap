import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { FilePurpose, StorageDriver } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";

function resolveSafePath(rootDir: string, storageKey: string): string {
  const normalizedKey = storageKey.replace(/^\/+/, "");
  const fullPath = path.resolve(rootDir, normalizedKey);
  const resolvedRoot = path.resolve(rootDir);
  if (!fullPath.startsWith(resolvedRoot + path.sep) && fullPath !== resolvedRoot) {
    throw new Error("Invalid storage key path traversal attempt");
  }
  return fullPath;
}

export async function savePrivateFile(params: {
  subdir: string;
  originalFilename: string;
  mimeType: string;
  purpose: FilePurpose;
  content: Buffer | string;
}) {
  const env = getEnv();
  const rootDir = env.LOCAL_STORAGE_ROOT_ABS;
  const buffer = typeof params.content === "string" ? Buffer.from(params.content, "utf-8") : params.content;
  const sha256 = sha256Hex(buffer);

  const safeExt = path.extname(params.originalFilename).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
  const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExt}`;
  const cleanSubdir = params.subdir.replace(/[^a-zA-Z0-9/_-]/g, "");
  const storageKey = path.posix.join(cleanSubdir, uniqueName);
  const fullPath = resolveSafePath(rootDir, storageKey);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);

  const stored = await prisma.storedFile.create({
    data: {
      driver: StorageDriver.LOCAL,
      storageKey,
      originalFilename: path.basename(params.originalFilename),
      mimeType: params.mimeType,
      sizeBytes: buffer.byteLength,
      sha256,
      purpose: params.purpose,
    },
  });

  return stored;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const env = getEnv();
  const fullPath = resolveSafePath(env.LOCAL_STORAGE_ROOT_ABS, storageKey);
  return fs.readFile(fullPath);
}

export async function deletePrivateFileIfUnused(storedFileId: string) {
  const file = await prisma.storedFile.findUnique({
    where: { id: storedFileId },
    include: {
      kmlVersions: { select: { id: true } },
      geojsonVersions: { select: { id: true } },
      reportVersions: { select: { id: true } },
    },
  });

  if (!file) return;

  const refCount =
    file.kmlVersions.length + file.geojsonVersions.length + file.reportVersions.length;
  if (refCount > 0) return;

  const env = getEnv();
  const fullPath = resolveSafePath(env.LOCAL_STORAGE_ROOT_ABS, file.storageKey);
  await fs.unlink(fullPath).catch(() => {});
  await prisma.storedFile.delete({ where: { id: file.id } }).catch(() => {});
}
