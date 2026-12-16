import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/http";
import { requireAdmin } from "@/services/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const format = req.nextUrl.searchParams.get("format");

    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            email: true,
            profile: { select: { fullName: true } },
          },
        },
        subscription: {
          select: { razorpaySubscriptionId: true },
        },
      },
    });

    if (format === "csv") {
      const header = [
        "Payment ID",
        "User Name",
        "User Email",
        "Amount (INR)",
        "Currency",
        "Gateway",
        "Transaction Reference",
        "Subscription Reference",
        "Status",
        "Paid At",
        "Created At",
      ].join(",");

      const rows = payments.map((p) => {
        const cells = [
          p.id,
          p.user.profile?.fullName || "",
          p.user.email,
          (p.amountPaise / 100).toFixed(2),
          p.currency,
          p.gateway,
          p.razorpayPaymentId || "",
          p.subscription?.razorpaySubscriptionId || "",
          p.status,
          p.paidAt ? p.paidAt.toISOString() : "",
          p.createdAt.toISOString(),
        ];
        return cells.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",");
      });

      const csv = [header, ...rows].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="landslidemap-payments-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({ payments });
  } catch (err) {
    return handleApiError(err);
  }
}
