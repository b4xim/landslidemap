import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  const [subscriptions, manualGrants] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { email: true, profile: { select: { fullName: true } } } },
        plan: true,
      },
    }),
    prisma.manualSubscriptionGrant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { email: true, profile: { select: { fullName: true } } } },
        grantedBy: { select: { email: true } },
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Billing</p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">Subscription Management</h1>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#090d1a]">Razorpay Gateway Subscriptions</h2>
        <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
          {subscriptions.length === 0 ? (
            <p className="p-6 text-sm text-[#64748b]">No Razorpay subscriptions created yet.</p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Start</th>
                  <th className="px-4 py-3">Period End</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Gateway Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efede7]">
                {subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#141c24]">{s.user.profile?.fullName || s.user.email}</p>
                      <p className="text-[#66737e]">{s.user.email}</p>
                    </td>
                    <td className="px-4 py-3">{s.plan.name}</td>
                    <td className="px-4 py-3 font-mono-gis">₹{(s.plan.pricePaise / 100).toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3 font-mono-gis">
                      {s.currentPeriodStart ? new Date(s.currentPeriodStart).toLocaleDateString("en-IN") : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono-gis">
                      {s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString("en-IN") : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={s.status === "ACTIVE" ? "success" : s.status === "CANCELLED" ? "warning" : "neutral"}>
                        {s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono-gis">{s.razorpaySubscriptionId || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#141c24]">Manual Subscription Grants (Separate from Razorpay)</h2>
        <div className="overflow-x-auto rounded-[4px] border border-[#dad8d0] bg-white">
          {manualGrants.length === 0 ? (
            <p className="p-6 text-sm text-[#66737e]">No manual subscription grants issued.</p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#dad8d0] bg-[#f7f6f2] uppercase text-[#43505c]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Granted By</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efede7]">
                {manualGrants.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3">{g.user.email}</td>
                    <td className="px-4 py-3">{g.reason}</td>
                    <td className="px-4 py-3">{g.grantedBy.email}</td>
                    <td className="px-4 py-3 font-mono-gis">{new Date(g.expiresAt).toLocaleDateString("en-IN")}</td>
                    <td className="px-4 py-3">
                      <Badge tone={g.status === "ACTIVE" ? "success" : "neutral"}>{g.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
