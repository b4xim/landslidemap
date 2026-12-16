import Link from "next/link";
import { MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const REGION_GROUPS: Array<{ region: string; slugs: string[] }> = [
  {
    region: "Northern Kerala",
    slugs: ["kasaragod", "kannur", "wayanad", "kozhikode", "malappuram"],
  },
  {
    region: "Central Kerala & High Ranges",
    slugs: ["palakkad", "thrissur", "ernakulam", "idukki", "kottayam"],
  },
  {
    region: "Southern Kerala",
    slugs: ["alappuzha", "pathanamthitta", "kollam", "thiruvananthapuram"],
  },
];

export default async function CoveragePage() {
  const districts = await prisma.district.findMany({
    orderBy: { displayOrder: "asc" },
    select: { id: true, name: true, slug: true },
  });

  const bySlug = new Map(districts.map((d) => [d.slug, d]));

  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
            Kerala Spatial Coverage
          </p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            14 Districts of Kerala
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
            All 14 administrative districts of Kerala are included in a single Landslide Map Premium subscription, with interactive polygon overlays, place search, and coordinate inspection.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
        {REGION_GROUPS.map((group) => (
          <section key={group.region}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#25439a]">
              {group.region}
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.slugs.map((slug) => {
                const district = bySlug.get(slug);
                if (!district) return null;
                return (
                  <Link
                    key={district.id}
                    href={`/map?district=${district.slug}`}
                    className="flex items-center justify-between rounded-xl border border-[#e2e7f5] bg-white p-4 transition-all hover:border-[#25439a] hover:bg-[#edf1fc]"
                  >
                    <div className="flex items-center gap-2.5">
                      <MapPin
                        className={`h-4 w-4 ${
                          district.slug === "alappuzha" ? "text-emerald-600" : "text-[#25439a]"
                        }`}
                      />
                      <div>
                        <span className="font-medium text-[#090d1a]">{district.name}</span>
                        {district.slug === "alappuzha" && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            All Green Zone
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#1a337a]">Open Map →</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#cfd8f3] bg-orbit-card-wash p-7">
          <div>
            <h2 className="text-lg font-medium text-[#090d1a]">
              All 14 districts in one subscription
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Subscribe once at ₹1,999/month for unified GIS access across Kerala.
            </p>
          </div>
          <Link
            href="/pricing"
            className="rounded-full bg-[#070b18] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#162759]"
          >
            View Subscription Plan
          </Link>
        </div>
      </div>
    </div>
  );
}
