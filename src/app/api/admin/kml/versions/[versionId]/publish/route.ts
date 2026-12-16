import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";
import { publishMapVersion } from "@/services/kml-pipeline";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ versionId: string }> }
) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const admin = await requireAdmin();
    const { versionId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const confirmOverwrite = Boolean(body?.confirmOverwrite);

    await publishMapVersion({
      versionId,
      actorId: admin.id,
      confirmOverwrite,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ published: true });
  } catch (err) {
    if (err instanceof Error && err.message === "CONFIRM_OVERWRITE_REQUIRED") {
      return NextResponse.json(
        {
          error: "A published version already exists for this district. Explicit confirmation is required to replace it.",
          requiresConfirmation: true,
        },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
