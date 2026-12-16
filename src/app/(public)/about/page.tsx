import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
            About the Platform
          </p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">Landslide Map</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
            An independent commercial GIS platform built to make district-wise landslide hazard zone datasets across Kerala accessible through an interactive web viewer.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-6 px-4 py-14 text-sm leading-relaxed text-[#475569] sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-[#e2e7f5] bg-white p-7">
          <h2 className="text-lg font-medium text-[#090d1a]">Purpose</h2>
          <p className="mt-2">
            Evaluating terrain susceptibility in Kerala&apos;s coastal, midland, and highland districts requires clear spatial overlays paired with reliable local place and coordinate navigation. Landslide Map converts curated district KML hazard datasets into structured GeoJSON layers rendered on interactive web maps.
          </p>
        </section>

        <section className="rounded-2xl border border-[#e2e7f5] bg-white p-7">
          <h2 className="text-lg font-medium text-[#090d1a]">Data Integrity &amp; Independence</h2>
          <p className="mt-2">
            Landslide Map is a private informational platform and does not claim government affiliation, certification, or emergency dispatch authority.
          </p>
        </section>

        <section className="rounded-2xl border border-[#fcd34d] bg-[#fffbeb] p-7 text-[#92400e]">
          <h2 className="text-base font-semibold">Important Notice</h2>
          <p className="mt-2">
            Maps provided on Landslide Map must not be interpreted as real-time landslide predictions, early warning alerts, or guarantees of site safety. Please review our{" "}
            <Link href="/disclaimer" className="font-semibold underline">
              full Disclaimer
            </Link>{" "}
            before relying on spatial overlays.
          </p>
        </section>
      </div>
    </div>
  );
}
