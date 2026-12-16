import { NextRequest, NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { issuePasswordResetToken } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const { email } = forgotPasswordSchema.parse(body);

    await issuePasswordResetToken(email);
    return NextResponse.json({
      message: "If an account exists for that email address, a password reset link has been sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
