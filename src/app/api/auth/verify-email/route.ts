import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/http";
import { verifyEmailToken } from "@/services/auth";

const verifySchema = z.object({
  token: z.string().min(16),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token } = verifySchema.parse(body);
    await verifyEmailToken(token);
    return NextResponse.json({ message: "Email verified successfully" });
  } catch (err) {
    return handleApiError(err);
  }
}
