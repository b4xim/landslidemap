import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { email: true, profile: { select: { fullName: true } } } },
    },
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="bg-orbit-hero flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <div>
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Ledger</p>
          <h1 className="mt-1 text-2xl font-normal tracking-tight">Payment Records</h1>
        </div>
        <a
          href="/api/admin/payments?format=csv"
          className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#060b19] hover:bg-[#e2e8f0]"
        >
          Export CSV
        </a>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
        {payments.length === 0 ? (
          <p className="p-6 text-sm text-[#64748b]">No payment transactions recorded yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase text-[#475569]">
              <tr>
                <th className="px-4 py-3">Payment ID</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Gateway</th>
                <th className="px-4 py-3">Transaction Ref</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono-gis">{p.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141c24]">{p.user.profile?.fullName || p.user.email}</p>
                    <p className="text-[#66737e]">{p.user.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono-gis">₹{(p.amountPaise / 100).toLocaleString("en-IN")} {p.currency}</td>
                  <td className="px-4 py-3 font-mono-gis">{new Date(p.paidAt || p.createdAt).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3">{p.gateway}</td>
                  <td className="px-4 py-3 font-mono-gis">{p.razorpayPaymentId || "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === "CAPTURED" ? "success" : p.status === "FAILED" ? "danger" : "neutral"}>
                      {p.status}
                    </Badge>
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
