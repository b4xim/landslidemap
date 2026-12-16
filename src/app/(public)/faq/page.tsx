import { prisma } from "@/lib/prisma";
import { FaqAccordion } from "@/components/ui/FaqAccordion";

export const dynamic = "force-dynamic";

const BASE_FAQS = [
  {
    id: "base-1",
    question: "How much does Landslide Map cost?",
    answer:
      "Landslide Map Premium costs ₹1,999 per month (INR), billed monthly as a recurring subscription through Razorpay.",
  },
  {
    id: "base-2",
    question: "Do I need to buy districts individually?",
    answer:
      "No. All 14 Kerala districts are covered under the single Landslide Map Premium subscription. Individual district purchases are not offered.",
  },
  {
    id: "base-3",
    question: "Can I search by coordinates and keep the hazard overlay visible?",
    answer:
      "Yes. Entering decimal coordinates (for example, 10.8505, 76.2711) in the viewer search bar navigates directly to that point and places a temporary marker without clearing your selected district or hazard polygon overlay.",
  },
  {
    id: "base-4",
    question: "What happens if I cancel my subscription?",
    answer:
      "When you cancel your recurring subscription, automatic renewals stop and you retain access until the end of your confirmed paid-through billing cycle.",
  },
];

export default async function FaqPage() {
  const cmsFaqs = await prisma.content.findMany({
    where: { type: "FAQ", isPublished: true },
    orderBy: { sortOrder: "asc" },
  });

  const items = [
    ...cmsFaqs.map((f) => ({ id: f.id, question: f.title, answer: f.bodyMarkdown })),
    ...BASE_FAQS,
  ];

  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">FAQ</p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            Frequently Asked Questions
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <FaqAccordion items={items} />
      </div>
    </div>
  );
}
