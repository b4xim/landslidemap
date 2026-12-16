import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Check, Layers, LocateFixed, MapPin, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";
import { FaqAccordion } from "@/components/ui/FaqAccordion";

export const dynamic = "force-dynamic";

const FALLBACK_DISTRICTS = [
  { name: "Thiruvananthapuram", slug: "thiruvananthapuram" },
  { name: "Kollam", slug: "kollam" },
  { name: "Pathanamthitta", slug: "pathanamthitta" },
  { name: "Alappuzha", slug: "alappuzha" },
  { name: "Kottayam", slug: "kottayam" },
  { name: "Idukki", slug: "idukki" },
  { name: "Ernakulam", slug: "ernakulam" },
  { name: "Thrissur", slug: "thrissur" },
  { name: "Palakkad", slug: "palakkad" },
  { name: "Malappuram", slug: "malappuram" },
  { name: "Kozhikode", slug: "kozhikode" },
  { name: "Wayanad", slug: "wayanad" },
  { name: "Kannur", slug: "kannur" },
  { name: "Kasaragod", slug: "kasaragod" },
];

export default async function HomePage() {
  let districts = FALLBACK_DISTRICTS;
  let dbFaqs: Array<{ id: string; title: string; bodyMarkdown: string }> = [];
  let isLoggedIn = false;
  let hasAccess = false;

  try {
    const user = await getCurrentUser();
    isLoggedIn = Boolean(user);
    if (user) {
      const access = await getUserSubscriptionAccess(user.id);
      hasAccess = access.hasAccess;
    }

    const rows = await prisma.district.findMany({
      orderBy: { displayOrder: "asc" },
      select: { name: true, slug: true },
    });
    if (rows.length > 0) districts = rows;

    dbFaqs = await prisma.content.findMany({
      where: { type: "FAQ", isPublished: true },
      orderBy: { sortOrder: "asc" },
      take: 6,
      select: { id: true, title: true, bodyMarkdown: true },
    });
  } catch {
    // Graceful fallback before DB initialization
  }

  const defaultFaqs = [
    {
      id: "f1",
      question: "What does a Landslide Map Premium subscription include?",
      answer:
        "One monthly subscription at ₹1,999/month unlocks the interactive GIS map viewer across Kerala's districts, place and coordinate search, satellite terrain view, and dataset updates.",
    },
    {
      id: "f2",
      question: "Are individual district plans sold separately?",
      answer:
        "No. All 14 Kerala districts are included under a single Landslide Map Premium plan.",
    },
    {
      id: "f3",
      question: "Can I search by exact GPS coordinates?",
      answer:
        "Yes. Enter decimal latitude and longitude coordinates directly into the viewer search bar (for example, 10.8505, 76.2711) or use My Location while keeping hazard overlays active.",
    },
    {
      id: "f4",
      question: "Are these maps real-time landslide predictions or emergency alerts?",
      answer:
        "No. Landslide Map provides informational spatial hazard zone overlays. Always follow official instructions issued by disaster management authorities.",
    },
  ];

  const faqs =
    dbFaqs.length > 0
      ? dbFaqs.map((f) => ({ id: f.id, question: f.title, answer: f.bodyMarkdown }))
      : defaultFaqs;

  return (
    <div>
      {/* 1. HERO — Atmospheric Midnight Cobalt Canvas */}
      <section className="bg-orbit-hero relative overflow-hidden border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-4 pt-24 pb-12 sm:px-6 sm:pt-32 sm:pb-24 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-6">
              <p className="font-mono-gis text-[11px] uppercase tracking-[0.18em] text-[#93c5fd] sm:text-xs">
                Kerala Spatial Hazard Intelligence
              </p>
              <h1 className="mt-3 text-[34px] leading-[1.08] font-normal tracking-[-0.03em] text-white sm:mt-4 sm:text-6xl sm:leading-[1.06]">
                The Geospatial Layer for Kerala Landslide Zones.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/75 sm:mt-5 sm:text-base">
                Inspect district-wise hazard polygon overlays on standard and satellite terrain maps, search towns or GPS coordinates, and examine zone attributes across Kerala.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                {hasAccess ? (
                  <>
                    <Link
                      href="/map"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#060b19] transition-colors hover:bg-[#e2e8f0] sm:w-auto"
                    >
                      Open Map Viewer
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/coverage"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/20 sm:w-auto"
                    >
                      Browse Districts
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/map"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#060b19] transition-colors hover:bg-[#e2e8f0] sm:w-auto"
                    >
                      Explore Map
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href={isLoggedIn ? "/account" : "/pricing"}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/20 sm:w-auto"
                    >
                      Subscribe — ₹1,999/mo
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Hero Right: Exact 3:4 Kerala Hazard Map Frame + Side Legend (zero blank bars) */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#4f74e3]/35 bg-gradient-to-b from-[#0f1f4d]/65 via-[#081230]/85 to-[#050914]/95 p-3.5 shadow-[0_24px_80px_rgba(23,49,122,0.45)] backdrop-blur-xl sm:p-4">
                <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 text-xs">
                  <div className="flex items-center gap-2 text-white/85">
                    <span className="h-2 w-2 rounded-full bg-[#60a5fa] shadow-[0_0_8px_#60a5fa]" />
                    <span className="font-medium tracking-tight">Kerala Hazard Terrain</span>
                  </div>
                  <span className="rounded-full border border-[#4f74e3]/35 bg-[#1b3688]/40 px-2.5 py-0.5 font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]">
                    14 Districts
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12 sm:items-stretch">
                  {/* Exact 3:4 portrait aspect ratio matching 864x1152 image */}
                  <div className="mx-auto w-full max-w-[300px] sm:col-span-8 sm:max-w-none">
                    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-white/12 bg-[#060b1c]">
                      <Image
                        src="/images/kerala-hazard-hero-cobalt.jpg"
                        alt="Kerala cartographic terrain map showing landslide hazard zone overlays"
                        fill
                        priority
                        sizes="(max-width: 640px) 300px, 380px"
                        className="object-cover object-center"
                      />
                    </div>
                  </div>

                  {/* Card Side Panel on desktop, compact row on mobile */}
                  <div className="flex flex-col justify-between gap-3 sm:col-span-4">
                    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                      <p className="font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]">
                        Susceptibility
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2 sm:flex-col sm:gap-2">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/90">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#dc3030]" /> High
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/90">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#ffcf00]" /> Moderate
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/90">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#40b050]" /> Low
                        </span>
                      </div>
                    </div>

                    <div className="hidden rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-white/70 sm:block">
                      <p className="font-mono-gis text-[10px] uppercase tracking-wider text-white/50">
                        Viewer Tools
                      </p>
                      <ul className="mt-2 space-y-1.5 text-white/80">
                        <li>• District Bounding Fit</li>
                        <li>• Place &amp; Lat/Lng Search</li>
                        <li>• Satellite &amp; Road Layers</li>
                        <li>• My Location GPS</li>
                      </ul>
                    </div>

                    <p className="hidden font-mono-gis text-[10px] uppercase tracking-wider text-[#93c5fd]/75 sm:block">
                      Illustrative Preview
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Oversized Brand Display Baseline — desktop/tablet only for cleaner mobile flow */}
          <div className="mt-14 hidden justify-between gap-4 border-t border-white/10 pt-8 sm:flex sm:items-end">
            <p className="text-5xl font-medium tracking-[-0.04em] text-white/95 lg:text-7xl">
              Landslide Map
            </p>
            <p className="font-mono-gis text-xs uppercase tracking-[0.18em] text-white/55">
              14 Districts • Interactive GIS • INR ₹1,999/mo
            </p>
          </div>
        </div>
      </section>

      {/* 2. WHITE SECTION — Editorial Split + Stepped Ice-Blue Cards */}
      <section className="bg-white py-12 text-[#090d1a] sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
            <div className="lg:col-span-6">
              <h2 className="text-2xl font-normal tracking-[-0.025em] text-[#090d1a] sm:text-4xl sm:leading-[1.15]">
                Every terrain assessment stands alone — until one GIS platform brings Kerala together.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#475569] sm:mt-4">
                Inspect structured district polygon layers alongside live location search, coordinate pins, and high-resolution satellite terrain.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:col-span-6 lg:items-end">
              <div className="rounded-2xl border border-[#e2e7f5] bg-white p-4 shadow-xs sm:p-6">
                <p className="text-3xl font-light tracking-[-0.03em] text-[#090d1a] sm:text-4xl">
                  14
                </p>
                <p className="mt-3 text-xs font-semibold text-[#090d1a] sm:mt-4">Kerala Districts</p>
                <p className="mt-1 hidden text-xs leading-relaxed text-[#64748b] sm:block">
                  Complete state-wide district framework included in one plan.
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#e2e7f5] bg-gradient-to-b from-white to-[#f2f5fd] p-4 shadow-xs sm:min-h-[210px] sm:p-6">
                <p className="text-2xl font-light tracking-[-0.03em] text-[#090d1a] sm:text-3xl">
                  GPS
                </p>
                <div className="mt-3 sm:mt-0">
                  <p className="text-xs font-semibold text-[#090d1a]">Location &amp; Coords</p>
                  <p className="mt-1 hidden text-xs leading-relaxed text-[#64748b] sm:block">
                    Pinpoint towns, addresses, or decimal lat/lng coordinates over terrain.
                  </p>
                </div>
              </div>

              <div className="bg-orbit-card-wash col-span-2 flex items-center justify-between rounded-2xl border border-[#cfd8f3] p-5 shadow-xs sm:col-span-1 sm:min-h-[255px] sm:flex-col sm:items-start sm:justify-between sm:p-6">
                <p className="text-3xl font-semibold tracking-[-0.04em] tabular-nums text-[#090d1a] sm:text-4xl">
                  ₹1,999
                </p>
                <div className="text-right sm:text-left">
                  <p className="text-xs font-semibold text-[#090d1a]">Monthly All-Access</p>
                  <p className="mt-0.5 hidden text-xs leading-relaxed text-[#475569] sm:block">
                    Every district included in one transparent INR subscription.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DARK COBALT SHOWCASE — Atmospheric Obsidian-Cobalt Glass Cards */}
      <section className="bg-orbit-dark border-y border-white/10 py-14 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end sm:gap-6">
            <p className="hidden max-w-xs text-xs leading-relaxed text-white/60 sm:block">
              Built for geospatial inspection, site awareness, and rapid coordinate verification across Kerala.
            </p>
            <h2 className="text-2xl font-normal tracking-[-0.025em] text-white sm:text-4xl">
              What Can Landslide Map
              <br className="hidden sm:inline" /> Do For Your Assessment?
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:mt-12 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            <Link
              href="/map"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#4f74e3]/50 bg-gradient-to-br from-[#1d3b94]/80 via-[#0e1f54]/90 to-[#060d24] p-5 text-white shadow-[0_0_40px_rgba(37,67,154,0.22)] transition-all hover:-translate-y-1 hover:border-[#7da0ff] sm:min-h-[280px] sm:p-7"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#93c5fd] ring-1 ring-white/15 sm:h-10 sm:w-10">
                  <Layers className="h-4 w-4" />
                </span>
                <span className="font-mono-gis text-xs text-[#93c5fd]">01</span>
              </div>
              <div className="mt-5 sm:mt-0">
                <h3 className="text-lg font-medium tracking-tight text-white sm:text-xl">
                  District Hazard Overlays
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/75">
                  Switch between Kerala districts to fit bounds and inspect color-coded hazard polygons.
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3.5 sm:mt-6 sm:pt-4">
                  <span className="text-xs font-semibold text-[#93c5fd]">Open Viewer</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#060b19] transition-transform group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>

            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-white backdrop-blur-md transition-all hover:border-white/25 hover:bg-white/[0.06] sm:min-h-[280px] sm:p-7">
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-[#93c5fd] ring-1 ring-white/10 sm:h-10 sm:w-10">
                  <Search className="h-4 w-4" />
                </span>
                <span className="font-mono-gis text-xs text-white/45">02</span>
              </div>
              <div className="mt-5 sm:mt-0">
                <h3 className="text-lg font-medium tracking-tight text-white">
                  Place &amp; Address Search
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/65">
                  Kerala-biased autocomplete for towns, villages, panchayats, and landmarks while preserving overlays.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-white backdrop-blur-md transition-all hover:border-white/25 hover:bg-white/[0.06] sm:min-h-[280px] sm:p-7">
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-[#93c5fd] ring-1 ring-white/10 sm:h-10 sm:w-10">
                  <MapPin className="h-4 w-4" />
                </span>
                <span className="font-mono-gis text-xs text-white/45">03</span>
              </div>
              <div className="mt-5 sm:mt-0">
                <h3 className="text-lg font-medium tracking-tight text-white">
                  Coordinate Navigation
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/65">
                  Paste decimal latitude &amp; longitude (e.g. 10.8505, 76.2711) to inspect any exact coordinate.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-white backdrop-blur-md transition-all hover:border-white/25 hover:bg-white/[0.06] sm:min-h-[280px] sm:p-7">
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-[#93c5fd] ring-1 ring-white/10 sm:h-10 sm:w-10">
                  <LocateFixed className="h-4 w-4" />
                </span>
                <span className="font-mono-gis text-xs text-white/45">04</span>
              </div>
              <div className="mt-5 sm:mt-0">
                <h3 className="text-lg font-medium tracking-tight text-white">
                  My Location &amp; Satellite
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/65">
                  On-demand GPS positioning with accuracy radius over satellite terrain or road maps.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHITE SECTION — Refined Platform Architecture Grid */}
      <section className="bg-white py-14 text-[#090d1a] sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 pb-8 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pb-12">
            <div className="lg:col-span-4">
              <span className="inline-flex items-center rounded-full border border-[#cfd8f3] bg-[#f5f7fc] px-3 py-1 font-mono-gis text-[11px] uppercase tracking-wider text-[#25439a]">
                Platform Architecture
              </span>
            </div>
            <div className="lg:col-span-8">
              <h2 className="text-2xl font-normal tracking-[-0.025em] text-[#090d1a] sm:text-4xl sm:leading-[1.15]">
                We coordinate district hazard overlays, search, and terrain inspection in one workspace.
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
            <div className="bg-orbit-hero flex flex-col justify-between rounded-2xl p-6 text-white shadow-lg sm:p-8 md:col-span-2 lg:flex-row lg:items-center lg:gap-8">
              <div className="max-w-2xl">
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono-gis text-xs text-[#93c5fd]">
                    01
                  </span>
                  <span className="text-xs font-medium uppercase tracking-wider text-[#93c5fd]">
                    Interactive GIS Map Viewer
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-normal tracking-tight text-white sm:text-2xl">
                  Select any Kerala district, search towns or GPS coordinates, and inspect hazard zones on live satellite terrain.
                </h3>
              </div>
              <div className="mt-5 shrink-0 lg:mt-0">
                <Link
                  href="/map"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-semibold text-[#060b19] transition-colors hover:bg-[#e2e8f0] sm:w-auto"
                >
                  Open Map Viewer
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e2e7f5] bg-[#f5f7fc] p-5 transition-colors hover:border-[#cfd8f3] sm:p-7">
              <div className="flex items-center justify-between">
                <span className="font-mono-gis text-xs font-semibold text-[#25439a]">02</span>
                <ArrowUpRight className="h-4 w-4 text-[#64748b]" />
              </div>
              <h3 className="mt-3 text-base font-medium text-[#090d1a] sm:mt-4 sm:text-lg">
                Account &amp; Subscription
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Register with Email or Google OAuth and activate Landslide Map Premium via Razorpay.
              </p>
            </div>

            <div className="rounded-2xl border border-[#e2e7f5] bg-[#f5f7fc] p-5 transition-colors hover:border-[#cfd8f3] sm:p-7">
              <div className="flex items-center justify-between">
                <span className="font-mono-gis text-xs font-semibold text-[#25439a]">03</span>
                <ArrowUpRight className="h-4 w-4 text-[#64748b]" />
              </div>
              <h3 className="mt-3 text-base font-medium text-[#090d1a] sm:mt-4 sm:text-lg">
                Overlay Persistence
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Searching places or coordinates drops inspection pins without clearing your active district overlay.
              </p>
            </div>

            <div className="hidden rounded-2xl border border-[#e2e7f5] bg-[#f5f7fc] p-7 transition-colors hover:border-[#cfd8f3] md:col-span-2 md:block">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <span className="font-mono-gis text-xs font-semibold text-[#25439a]">04</span>
                  <h3 className="mt-2 text-lg font-medium text-[#090d1a]">
                    Automatic Dataset Updates
                  </h3>
                  <p className="mt-1 text-sm text-[#475569]">
                    All verified district map updates are included automatically under your monthly subscription.
                  </p>
                </div>
                <Link
                  href="/coverage"
                  className="inline-flex shrink-0 items-center rounded-full border border-[#cbd5e1] bg-white px-5 py-2 text-xs font-semibold text-[#090d1a] hover:bg-[#edf1fc]"
                >
                  Explore Districts
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DARK COBALT DISTRICT INDEX — Numbered 01–14 Architectural Tiles */}
      <section className="bg-orbit-dark border-t border-white/10 py-14 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:gap-6 sm:pb-8">
            <div>
              <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
                Geographic Coverage
              </p>
              <h2 className="mt-1.5 text-2xl font-normal tracking-[-0.025em] text-white sm:mt-2 sm:text-4xl">
                All 14 Kerala Districts
              </h2>
            </div>
            <Link
              href="/coverage"
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15"
            >
              Regional Directory
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-7">
            {districts.map((d, idx) => (
              <Link
                key={d.slug}
                href={`/map?district=${d.slug}`}
                className="group flex min-h-[78px] flex-col justify-between rounded-xl border border-white/12 bg-white/[0.04] p-3 transition-all hover:-translate-y-0.5 hover:border-white/30 hover:bg-white hover:text-[#090d1a] sm:min-h-[104px] sm:rounded-2xl sm:p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-gis text-[10px] text-[#93c5fd] group-hover:text-[#25439a] sm:text-[11px]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-white/40 transition-colors group-hover:text-[#090d1a]" />
                </div>
                <div>
                  <p className="truncate text-xs font-medium sm:text-sm">{d.name}</p>
                  {d.slug === "alappuzha" && (
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-emerald-300 group-hover:text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Green Zone
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. WHITE SECTION — Single Plan Pricing Showcase */}
      <section className="border-b border-[#e2e7f5] bg-[#f5f7fc] py-14 text-[#090d1a] sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-5">
              <p className="font-mono-gis text-xs font-semibold uppercase tracking-wider text-[#25439a]">
                Transparent Pricing
              </p>
              <h2 className="mt-2 text-2xl font-normal tracking-[-0.025em] text-[#090d1a] sm:text-4xl">
                One subscription. Every Kerala district.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                No per-district add-ons or tiered restrictions. Activate recurring monthly access via Razorpay and inspect any published Kerala district map immediately.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-[#cfd8f3] bg-white shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  <div className="bg-orbit-hero flex flex-col justify-between p-6 text-white sm:col-span-5 sm:p-7">
                    <div>
                      <p className="font-mono-gis text-[11px] uppercase tracking-wider text-[#93c5fd]">
                        All-Access Plan
                      </p>
                      <h3 className="mt-1.5 text-xl font-medium">Landslide Map Premium</h3>
                    </div>
                    <div className="mt-6 sm:mt-8">
                      <p className="text-4xl font-semibold tracking-[-0.04em] tabular-nums">
                        ₹1,999
                      </p>
                      <p className="mt-1.5 text-xs font-medium tracking-wide text-white/70">
                        per month • INR
                      </p>
                    </div>
                  </div>

                  <div className="bg-orbit-card-wash flex flex-col justify-between p-6 sm:col-span-7 sm:p-7">
                    <ul className="space-y-2.5 text-sm text-[#334155]">
                      {[
                        "All 14 Kerala districts included",
                        "Interactive GeoJSON hazard overlays",
                        "Place & landmark autocomplete",
                        "Direct lat/lng coordinate search",
                        "My Location GPS positioning",
                        "Satellite & standard terrain layers",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#25439a]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 flex flex-col gap-2.5 pt-3 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:pt-4">
                      {hasAccess ? (
                        <>
                          <Link
                            href="/map"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#070b18] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#162759] sm:w-auto"
                          >
                            Open Map Viewer
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            href="/account"
                            className="inline-flex w-full items-center justify-center rounded-full border border-[#cbd5e1] bg-white px-5 py-2.5 text-xs font-medium text-[#090d1a] hover:bg-[#f5f7fc] sm:w-auto"
                          >
                            Account &amp; Billing
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            href={isLoggedIn ? "/account" : "/register"}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#070b18] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#162759] sm:w-auto"
                          >
                            Subscribe Now
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            href="/pricing"
                            className="inline-flex w-full items-center justify-center rounded-full border border-[#cbd5e1] bg-white px-5 py-2.5 text-xs font-medium text-[#090d1a] hover:bg-[#f5f7fc] sm:w-auto"
                          >
                            Plan Details
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. INTERACTIVE FAQ ACCORDION DROPDOWNS */}
      <section className="bg-white py-14 text-[#090d1a] sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
            <div>
              <p className="font-mono-gis text-xs font-semibold uppercase tracking-wider text-[#25439a]">
                FAQ
              </p>
              <h2 className="mt-1.5 text-2xl font-normal tracking-[-0.025em] text-[#090d1a] sm:mt-2 sm:text-3xl">
                Frequently Asked Questions
              </h2>
            </div>
            <Link href="/faq" className="text-xs font-semibold text-[#25439a] hover:underline">
              View all questions →
            </Link>
          </div>

          <div className="mt-7 sm:mt-10">
            <FaqAccordion items={faqs} />
          </div>
        </div>
      </section>
    </div>
  );
}
