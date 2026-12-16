import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { clearSessionCookie, destroyCurrentSession } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    await destroyCurrentSession();
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
