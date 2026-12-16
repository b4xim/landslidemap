import Link from "next/link";
import { ArrowRight, Check, Shield } from "lucide-react";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";

export const dynamic = "force-dynamic";

const BENEFITS = [
  "Access to all 14 Kerala district hazard maps",
  "Interactive GIS map viewer with GeoJSON polygon overlays",
  "Color-coded hazard zone visualization & legend",
  "Place-name, village, address & landmark search",
  "Direct latitude/longitude coordinate navigation",
  "My Location GPS positioning with accuracy display",
  "Standard map and satellite imagery views",
  "Automatic access to dataset updates",
  "Dedicated account & billing history",
];

export default async function PricingPage() {
  let isLoggedIn = false;
  let hasAccess = false;

  try {
    const user = await getCurrentUser();
    isLoggedIn = Boolean(user);
    if (user) {
      const access = await getUserSubscriptionAccess(user.id);
      hasAccess = access.hasAccess;
    }
  } catch {
    // Graceful fallback
  }

  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
            Subscription Pricing
          </p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            One transparent plan for all 14 Kerala districts.
          </h1>
          <p className="mt-3 text-sm text-white/75">
            Single commercial plan with no per-district add-ons and no hidden tiers.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-[#cfd8f3] bg-white shadow-sm lg:col-span-7">
            <div className="bg-orbit-hero px-8 py-6 text-white">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <span className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
                    Commercial Plan
                  </span>
                  <h2 className="mt-1 text-2xl font-medium">Landslide Map Premium</h2>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-4xl font-semibold tracking-[-0.04em] tabular-nums">₹1,999</div>
                  <div className="mt-1 text-xs font-medium text-white/70">per month (INR) • Recurring</div>
                </div>
              </div>
            </div>

            <div className="p-8">
              <ul className="space-y-3 text-sm text-[#334155]">
                {BENEFITS.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#25439a]" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[#e2e7f5] pt-6">
                {hasAccess ? (
                  <>
                    <Link
                      href="/map"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#070b18] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#162759]"
                    >
                      Open Map Viewer
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/account"
                      className="rounded-full border border-[#cbd5e1] bg-white px-5 py-2.5 text-sm font-medium text-[#090d1a] hover:bg-[#f5f7fc]"
                    >
                      Account &amp; Billing
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={isLoggedIn ? "/account" : "/register"}
                      className="rounded-full bg-[#070b18] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#162759]"
                    >
                      {isLoggedIn ? "Subscribe Now" : "Create Account & Subscribe"}
                    </Link>
                    {!isLoggedIn && (
                      <Link
                        href="/account"
                        className="rounded-full border border-[#cbd5e1] bg-white px-5 py-2.5 text-sm font-medium text-[#090d1a] hover:bg-[#f5f7fc]"
                      >
                        Existing User? Manage Account
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[#cfd8f3] bg-orbit-card-wash p-7">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#090d1a]">
                <Shield className="h-4 w-4 text-[#25439a]" />
                Billing &amp; Access Policy
              </div>
              <dl className="mt-4 space-y-4 text-sm text-[#334155]">
                <div>
                  <dt className="font-semibold text-[#090d1a]">Billing Cycle</dt>
                  <dd>Monthly recurring via Razorpay Subscriptions.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#090d1a]">District Scope</dt>
                  <dd>All 14 districts of Kerala are included; individual district purchases are not offered.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#090d1a]">Cancellation</dt>
                  <dd>Cancel anytime. Access remains active until the end of your paid-through billing cycle.</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
