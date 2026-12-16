import { NextRequest, NextResponse } from "next/server";
import { processRazorpayWebhook } from "@/services/razorpay";

export async function POST(req: NextRequest) {
  // Read raw body as exact text for HMAC signature verification
  const rawBody = await req.text();
  const signatureHeader = req.headers.get("x-razorpay-signature");
  const eventIdHeader = req.headers.get("x-razorpay-event-id");

  const result = await processRazorpayWebhook({
    rawBody,
    signatureHeader,
    eventIdHeader,
  });

  return NextResponse.json(
    { ok: result.ok, duplicate: result.duplicate ?? false, message: result.message },
    { status: result.statusCode }
  );
}
