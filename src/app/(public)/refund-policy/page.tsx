export default function RefundPolicyPage() {
  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-28 pb-12 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Legal</p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            Refund and Cancellation Policy
          </h1>
        </div>
      </section>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-xs font-medium text-[#92400e]">
          Legal Review Notice: Verify refund timelines against Razorpay merchant compliance rules and Indian consumer law before commercial launch.
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#475569]">
        <section>
          <h2 className="text-base font-semibold text-[#141c24]">1. Subscription Cancellation</h2>
          <p className="mt-2">
            You may cancel your Landslide Map Premium recurring subscription at any time from your User Dashboard under &ldquo;My Subscription&rdquo;. Cancellation stops future monthly charges; your access remains active until the end of your current confirmed paid-through billing cycle.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">2. No Free Trial &amp; Billing Refunds</h2>
          <p className="mt-2">
            Because digital GIS dataset access is provisioned immediately upon subscription activation and no free trial is offered, monthly subscription charges are generally non-refundable once the billing cycle has started.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[#141c24]">3. Duplicate Charges &amp; Billing Errors</h2>
          <p className="mt-2">
            If you experience an accidental duplicate payment or verifiable technical billing error, contact{" "}
            <a href="mailto:landslidemap@gmail.com" className="font-medium text-[#25439a] underline">
              landslidemap@gmail.com
            </a>{" "}
            with your Razorpay payment reference within 7 days for review and resolution.
          </p>
        </section>
      </div>
      </div>
    </div>
  );
}
