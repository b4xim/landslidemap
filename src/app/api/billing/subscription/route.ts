import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { requireUser } from "@/services/auth";
import {
  cancelRazorpaySubscription,
  confirmCheckoutPaymentSignature,
  createRazorpaySubscriptionForUser,
} from "@/services/razorpay";
import { z } from "zod";

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const user = await requireUser();
    const result = await createRazorpaySubscriptionForUser(user.id);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const verifySchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_subscription_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function PUT(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const user = await requireUser();
    const body = await req.json();
    const parsed = verifySchema.parse(body);

    const outcome = await confirmCheckoutPaymentSignature({
      userId: user.id,
      razorpayPaymentId: parsed.razorpay_payment_id,
      razorpaySubscriptionId: parsed.razorpay_subscription_id,
      razorpaySignature: parsed.razorpay_signature,
    });

    return NextResponse.json({ verified: true, ...outcome });
  } catch (err) {
    return handleApiError(err);
  }
}

const cancelSchema = z.object({
  subscriptionId: z.string().min(1),
  cancelAtCycleEnd: z.boolean().optional().default(true),
});

export async function DELETE(req: NextRequest) {
  try {
    if (!assertSameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const user = await requireUser();
    const body = await req.json();
    const parsed = cancelSchema.parse(body);

    const updated = await cancelRazorpaySubscription({
      userId: user.id,
      subscriptionId: parsed.subscriptionId,
      cancelAtCycleEnd: parsed.cancelAtCycleEnd,
    });

    return NextResponse.json({ subscription: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
