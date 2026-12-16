import { NextRequest, NextResponse } from "next/server";
import { JobSourceType } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";
import { createMapVersionFromKml } from "@/services/kml-pipeline";

export async function POST(req: NextRequest) {
  try {
    const adminHost = (process.env.ADMIN_SUBDOMAIN_HOST || "").trim().toLowerCase();
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const host = rawHost.split(":")[0].trim().toLowerCase();
    if (adminHost && host !== adminHost) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const admin = await requireAdmin();
    const env = getEnv();
    const formData = await req.formData();

    const file = formData.get("file");
    const districtId = String(formData.get("districtId") || "").trim();
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const sourceAttribution = String(formData.get("sourceAttribution") || "").trim();
    const notes = String(formData.get("notes") || "").trim();
    const pubDateStr = String(formData.get("publicationDate") || "").trim();

    if (!districtId) {
      return NextResponse.json({ error: "District selection is required" }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "KML file is required" }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith(".kml")) {
      return NextResponse.json({ error: "Only .kml files are accepted" }, { status: 400 });
    }

    const maxBytes = env.MAX_KML_UPLOAD_MB * 1024 * 1024;
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        { error: `File size must be between 1 byte and ${env.MAX_KML_UPLOAD_MB} MB` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const publicationDate = pubDateStr ? new Date(pubDateStr) : null;

    const result = await createMapVersionFromKml({
      districtId,
      originalFilename: file.name,
      kmlBuffer: buffer,
      title: title || undefined,
      description: description || undefined,
      sourceAttribution: sourceAttribution || undefined,
      publicationDate: publicationDate && !Number.isNaN(publicationDate.getTime()) ? publicationDate : null,
      notes: notes || undefined,
      createdById: admin.id,
      sourceType: JobSourceType.DASHBOARD_UPLOAD,
      processImmediately: true,
    });

    if (result.status === "FAILED") {
      return NextResponse.json(
        {
          error: "error" in result ? result.error : "KML processing failed",
          versionId: result.versionId,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ result }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
