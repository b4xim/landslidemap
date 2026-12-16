import { prisma } from "@/lib/prisma";
import { requireUser } from "@/services/auth";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export default async function UserPaymentsPage() {
  const user = await requireUser();
  const payments = await prisma.payment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-[#dad8d0] pb-4">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#66737e]">Billing</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#141c24]">Payment History</h1>
      </div>

      <div className="overflow-x-auto rounded-[4px] border border-[#dad8d0] bg-white">
        {payments.length === 0 ? (
          <div className="p-8 text-sm text-[#66737e]">
            No payment transactions recorded for your account yet.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#dad8d0] bg-[#f7f6f2] text-xs uppercase tracking-wider text-[#43505c]">
              <tr>
                <th className="px-4 py-3 font-medium">Reference</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Gateway</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono-gis text-xs">
                    {p.razorpayPaymentId || p.id}
                  </td>
                  <td className="px-4 py-3 font-mono-gis">
                    ₹{(p.amountPaise / 100).toLocaleString("en-IN")} {p.currency}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#43505c]">
                    {p.gateway} {p.method ? `(${p.method})` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        p.status === "CAPTURED"
                          ? "success"
                          : p.status === "FAILED"
                          ? "danger"
                          : "neutral"
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono-gis text-xs text-[#43505c]">
                    {new Date(p.paidAt || p.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
