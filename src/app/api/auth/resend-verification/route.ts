import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { issueVerificationToken, requireUser } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const user = await requireUser();
    if (user.emailVerifiedAt) {
      return NextResponse.json({ message: "Email is already verified" });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`resend-verify:${user.id}:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Please try later." }, { status: 429 });
    }

    await issueVerificationToken(user.id, user.email, user.fullName);
    return NextResponse.json({ message: "Verification email sent" });
  } catch (err) {
    return handleApiError(err);
  }
}
