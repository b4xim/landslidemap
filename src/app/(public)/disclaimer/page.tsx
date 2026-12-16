export default function DisclaimerPage() {
  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-28 pb-12 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
            Informational GIS Platform Notice
          </p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">Disclaimer</h1>
        </div>
      </section>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-xs font-medium text-[#92400e]">
          Legal Review Notice: This legal disclaimer should be reviewed by qualified legal counsel prior to commercial launch.
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#475569]">
        <section>
          <h2 className="text-base font-semibold text-[#141c24]">1. Informational Use Only</h2>
          <p className="mt-2">
            Landslide Map is an informational geospatial hazard mapping platform. All district hazard maps, polygon boundaries, classifications, and location markers displayed on the platform are provided solely for general spatial awareness and informational inspection.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">2. Not Predictions, Alerts, or Safety Guarantees</h2>
          <p className="mt-2">Maps published on Landslide Map must NOT be interpreted as:</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Real-time landslide predictions or weather-triggered slope forecasts.</li>
            <li>Emergency warnings, evacuation alerts, or life-safety notifications.</li>
            <li>Guarantees of structural, agricultural, or property safety in any zone (including areas labeled &ldquo;Low&rdquo; or outside mapped polygons).</li>
            <li>A substitute for official instructions issued by the Government of Kerala, Kerala State Disaster Management Authority (KSDMA), district collectors, or emergency response agencies.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">3. No Government Affiliation</h2>
          <p className="mt-2">
            Landslide Map is an independent commercial software platform and is not affiliated with, endorsed by, or certified by any government department or public disaster management agency unless explicitly stated in verified dataset attribution metadata.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">4. Site-Specific Engineering Decisions</h2>
          <p className="mt-2">
            Users making land purchase, construction, civil engineering, or land-use decisions should obtain an on-site geotechnical assessment from licensed engineers and consult relevant statutory authorities.
          </p>
        </section>
      </div>
      </div>
    </div>
  );
}
