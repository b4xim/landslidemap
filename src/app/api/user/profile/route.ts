import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { profileUpdateSchema } from "@/lib/validation";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireUser } from "@/services/auth";

export async function GET() {
  try {
    const user = await requireUser();
    const record = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        roleCode: true,
        createdAt: true,
        profile: true,
      },
    });
    return NextResponse.json({ user: record });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const user = await requireUser();
    const body = await req.json();
    const parsed = profileUpdateSchema.parse(body);

    const profile = await prisma.userProfile.upsert({
      where: { userId: user.id },
      update: {
        fullName: parsed.fullName,
        phone: parsed.phone ?? null,
        organization: parsed.organization ?? null,
        districtInterest: parsed.districtInterest ?? null,
      },
      create: {
        userId: user.id,
        fullName: parsed.fullName,
        phone: parsed.phone ?? null,
        organization: parsed.organization ?? null,
        districtInterest: parsed.districtInterest ?? null,
      },
    });

    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}
