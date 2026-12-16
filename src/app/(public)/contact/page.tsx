"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Could not submit enquiry." });
      } else {
        setFeedback({ type: "success", text: data.message });
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      }
    } catch {
      setFeedback({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-white">
      <section className="bg-orbit-hero border-b border-white/10 pt-24 pb-10 text-white sm:pt-28 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Contact</p>
          <h1 className="mt-2 text-3xl font-normal tracking-[-0.025em] sm:text-4xl">
            Contact Support
          </h1>
          <p className="mt-2 text-sm text-white/75">
            Questions about subscriptions, district datasets, or technical access? Submit an enquiry below.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#e2e7f5] bg-white p-7 shadow-xs md:col-span-8"
          >
            {feedback && (
              <div
                className={`rounded-xl border px-4 py-3 text-sm ${
                  feedback.type === "success"
                    ? "border-[#86efac] bg-[#dcfce7] text-[#166534]"
                    : "border-[#fca5a5] bg-[#fee2e2] text-[#991b1b]"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-[#475569]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm focus:border-[#25439a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-[#475569]">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm focus:border-[#25439a] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#475569]">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm focus:border-[#25439a] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#475569]">
                Message
              </label>
              <textarea
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm focus:border-[#25439a] focus:outline-none"
              />
            </div>

            <Button type="submit" disabled={submitting}>
              {submitting ? "Sending..." : "Send Enquiry"}
            </Button>
          </form>

          <div className="space-y-4 md:col-span-4">
            <div className="rounded-2xl border border-[#cfd8f3] bg-orbit-card-wash p-6 text-sm">
              <h2 className="font-semibold text-[#090d1a]">Direct Support</h2>
              <p className="mt-2 text-[#334155]">
                Email:{" "}
                <a href="mailto:landslidemap@gmail.com" className="font-semibold text-[#25439a] underline">
                  landslidemap@gmail.com
                </a>
              </p>
              <p className="mt-4 text-xs leading-relaxed text-[#475569]">
                For emergencies or active landslide incidents, contact official state or district disaster response authorities immediately.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
