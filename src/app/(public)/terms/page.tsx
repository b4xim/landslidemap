export default function TermsPage() {
  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-28 pb-12 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Legal</p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            Terms and Conditions
          </h1>
        </div>
      </section>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-xs font-medium text-[#92400e]">
          Legal Review Notice: This template requires legal counsel review and insertion of business entity &amp; jurisdiction details before commercial launch.
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#475569]">
        <section>
          <h2 className="text-base font-semibold text-[#141c24]">1. Subscription &amp; Access</h2>
          <p className="mt-2">
            Landslide Map Premium is offered at ₹1,999 per month (INR) on a recurring monthly basis with no free trial. Access to protected GIS datasets and interactive hazard overlays requires an active, verified subscription or authorized administrative grant.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">2. Permitted Use &amp; Data Restrictions</h2>
          <p className="mt-2">
            Subscriptions are licensed for individual or internal business inspection via the Landslide Map web viewer. Automated scraping, bulk redistribution, unauthorized resale, or circumventing server-side GeoJSON access controls is strictly prohibited.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">3. Dataset Availability</h2>
          <p className="mt-2">
            All 14 Kerala districts are included in the subscription as datasets are published. District publication status is transparently listed on the District Coverage page.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">4. Limitation of Liability</h2>
          <p className="mt-2">
            Landslide Map provides informational spatial data &ldquo;as is&rdquo; without warranties of completeness or fitness for life-safety or structural engineering decisions. See our Disclaimer for mandatory usage boundaries.
          </p>
        </section>
      </div>
      </div>
    </div>
  );
}
