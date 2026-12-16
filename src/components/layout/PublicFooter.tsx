import Link from "next/link";
import Image from "next/image";

export function PublicFooter({
  siteName = "Landslide Map",
  supportEmail = "landslidemap@gmail.com",
}: {
  siteName?: string;
  supportEmail?: string;
}) {
  return (
    <footer className="bg-orbit-dark border-t border-white/10 text-[#94a3b8]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 md:gap-10">
          <div className="col-span-2">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/images/logo-header-white.png"
                alt={siteName}
                width={180}
                height={30}
                className="h-7 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70 sm:mt-4">
              District-wise landslide hazard zone mapping and spatial inspection across all 14 districts of Kerala.
            </p>
            <p className="mt-3 hidden max-w-md text-xs leading-relaxed text-white/45 sm:block">
              Informational GIS platform only. Maps do not constitute real-time predictions, emergency alerts, or a substitute for official government advisories.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/coverage" className="hover:text-white transition-colors">Kerala Districts</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
              <li><Link href="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
              <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Legal &amp; Policy</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link></li>
              <li><Link href="/terms" className="hover:text-white transition-colors">Terms &amp; Conditions</Link></li>
              <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/refund-policy" className="hover:text-white transition-colors">Refund &amp; Cancellation</Link></li>
            </ul>
            <p className="mt-4 text-xs">
              Support:{" "}
              <a href={`mailto:${supportEmail}`} className="text-[#93c5fd] underline hover:text-white">
                {supportEmail}
              </a>
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {siteName}. All rights reserved.</p>
          <p className="font-mono-gis">Kerala • 14 Districts</p>
        </div>
      </div>
    </footer>
  );
}
