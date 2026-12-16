import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { attachSessionCookie, authenticateWithPassword } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.parse(body);

    const { user, session } = await authenticateWithPassword({
      email: parsed.email,
      password: parsed.password,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        roleCode: user.roleCode,
        fullName: user.profile?.fullName ?? user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
      },
    });

    attachSessionCookie(res, session.rawToken, session.expiresAt);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
