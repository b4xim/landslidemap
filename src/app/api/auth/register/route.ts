import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { attachSessionCookie, createSession, registerUser } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const user = await registerUser({
      ...parsed,
      ipAddress: ip,
    });

    const session = await createSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          roleCode: user.roleCode,
          fullName: user.profile?.fullName ?? "",
          emailVerified: Boolean(user.emailVerifiedAt),
        },
        message: "Account created. Please verify your email address.",
      },
      { status: 201 }
    );

    attachSessionCookie(res, session.rawToken, session.expiresAt);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
