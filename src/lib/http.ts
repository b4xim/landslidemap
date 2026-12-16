import { NextRequest, NextResponse } from "next/server";
import { AuthError } from "@/services/auth";
import { ZodError } from "zod";

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.statusCode });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: err.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    console.error("API error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

/**
 * Lightweight CSRF origin verification for state-changing cookie-authenticated endpoints.
 */
export function assertSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser clients / curl / server-to-server
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return true;
  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}
