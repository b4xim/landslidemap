import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";
import { enforceMaintenanceGate } from "@/lib/maintenance";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AccountSubscriptionPanel } from "@/components/account/AccountSubscriptionPanel";
import { Badge } from "@/components/ui/Badge";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  await enforceMaintenanceGate();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/account");
  }

  const [access, payments] = await Promise.all([
    getUserSubscriptionAccess(user.id),
    prisma.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f7fc] text-[#090d1a]">
      <PublicHeader />

      {/* Atmospheric Orbit Header Banner */}
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-12">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <p className="font-mono-gis text-xs uppercase tracking-[0.16em] text-[#93c5fd]">
              Account &amp; Subscription
            </p>
            <h1 className="mt-2 text-2xl font-normal tracking-[-0.02em] text-white sm:text-3xl">
              {user.fullName}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm text-white/75">
              <span>{user.email}</span>
              <span className="h-1 w-1 rounded-full bg-white/30" />
              <span className="font-mono-gis text-xs text-[#93c5fd]">{access.statusLabel}</span>
            </div>
          </div>

          <Link
            href="/map"
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#060b19] shadow-[0_0_24px_rgba(96,165,250,0.28)] transition-colors hover:bg-[#dbeafe]"
          >
            Open Map Viewer
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <AccountSubscriptionPanel />

        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-[#090d1a]">Recent Payments</h2>
          {payments.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748b]">No payment transactions recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-[#e2e7f5] text-[#64748b] uppercase">
                  <tr>
                    <th className="py-2 pr-4">Reference</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-mono-gis">{p.razorpayPaymentId || p.id}</td>
                      <td className="py-2.5 pr-4 font-mono-gis">
                        ₹{(p.amountPaise / 100).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge tone={p.status === "CAPTURED" ? "success" : "danger"}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 font-mono-gis">
                        {new Date(p.paidAt || p.createdAt).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
