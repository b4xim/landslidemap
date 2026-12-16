export default function PrivacyPolicyPage() {
  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-28 pb-12 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Legal</p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">Privacy Policy</h1>
        </div>
      </section>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-xs font-medium text-[#92400e]">
          Legal Review Notice: Review and customize entity name, registered address, and grievance officer details under India&apos;s DPDP Act before commercial launch.
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#475569]">
        <section>
          <h2 className="text-base font-semibold text-[#141c24]">1. Information We Collect</h2>
          <p className="mt-2">
            When you register or subscribe to Landslide Map, we collect your name, email address, optional profile details (phone number, organization, preferred district), authentication credentials or Google OAuth identifier, and subscription billing references processed via Razorpay.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">2. Browser Location Data (My Location)</h2>
          <p className="mt-2">
            The My Location control in the GIS map viewer uses your browser&apos;s Geolocation API only when you explicitly click the button. Precise coordinates retrieved from your browser are rendered locally on your map view and are not continuously tracked or stored on our servers.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">3. Payment Information</h2>
          <p className="mt-2">
            Subscription payments are processed by Razorpay. Landslide Map does not store raw card numbers, CVV codes, or UPI credentials; we retain Razorpay customer, subscription, invoice, and payment reference identifiers for billing records and access verification.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">4. Cookies &amp; Security</h2>
          <p className="mt-2">
            We use essential HTTP-only session cookies to authenticate your account and enforce subscription access. Security audit logs may record IP addresses during authentication and administrative actions.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">5. Contact</h2>
          <p className="mt-2">
            For data access or deletion requests, email{" "}
            <a href="mailto:landslidemap@gmail.com" className="font-medium text-[#25439a] underline">
              landslidemap@gmail.com
            </a>.
          </p>
        </section>
      </div>
      </div>
    </div>
  );
}
