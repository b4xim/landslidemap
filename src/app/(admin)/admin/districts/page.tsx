import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export default async function AdminDistrictsPage() {
  const districts = await prisma.district.findMany({
    orderBy: { displayOrder: "asc" },
    include: {
      datasets: {
        where: { isPrimary: true },
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { publishedAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="bg-orbit-hero flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <div>
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">GIS Registry</p>
          <h1 className="mt-1 text-2xl font-normal tracking-tight">District Maps (14 Districts)</h1>
        </div>
        <Link
          href="/admin/kml"
          className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#060b19] hover:bg-[#e2e8f0]"
        >
          Manage KML Versions
        </Link>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase tracking-wider text-[#475569]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">Map Available</th>
              <th className="px-4 py-3">Current Version</th>
              <th className="px-4 py-3">Last Updated</th>
              <th className="px-4 py-3">Publication Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efede7]">
            {districts.map((d) => {
              const ds = d.datasets[0];
              const ver = ds?.versions[0];
              return (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-mono-gis text-[#66737e]">{d.code}</td>
                  <td className="px-4 py-3 font-medium text-[#141c24]">{d.name}</td>
                  <td className="px-4 py-3">{d.isPublished ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 font-mono-gis">{ver ? `v${ver.versionNumber}` : "—"}</td>
                  <td className="px-4 py-3 font-mono-gis text-[#66737e]">
                    {ver?.publishedAt
                      ? new Date(ver.publishedAt).toLocaleDateString("en-IN")
                      : new Date(d.updatedAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={d.isPublished ? "success" : "neutral"}>
                      {d.isPublished ? "Published" : "Unpublished"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {d.isPublished && (
                      <Link
                        href={`/map?district=${d.slug}`}
                        className="font-medium text-[#143628] underline"
                      >
                        View Map
                      </Link>
                    )}
                    <Link href="/admin/kml" className="font-medium text-[#43505c] underline">
                      KML
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
