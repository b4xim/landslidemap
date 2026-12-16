import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireSuperAdmin } from "@/services/auth";
import { runBulkFolderImport } from "@/services/folder-importer";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireSuperAdmin();
    const body = await req.json().catch(() => ({}));

    const report = await runBulkFolderImport({
      actorId: admin.id,
      explicitMapping:
        body?.explicitMapping && typeof body.explicitMapping === "object"
          ? (body.explicitMapping as Record<string, string>)
          : undefined,
      forceDuplicateHash: Boolean(body?.forceDuplicateHash),
    });

    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}
