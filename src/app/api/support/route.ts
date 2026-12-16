import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { supportEnquirySchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getCurrentUser } from "@/services/auth";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`support:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many enquiries submitted. Please wait." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = supportEnquirySchema.parse(body);
    const user = await getCurrentUser();

    const enquiry = await prisma.supportEnquiry.create({
      data: {
        userId: user?.id ?? null,
        name: parsed.name,
        email: parsed.email,
        subject: parsed.subject,
        message: parsed.message,
      },
    });

    return NextResponse.json(
      { id: enquiry.id, message: "Your enquiry has been recorded. Our support team will respond via email." },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
