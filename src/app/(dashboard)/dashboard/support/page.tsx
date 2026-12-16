"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

export default function UserSupportPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setName(d.user.profile?.fullName || "");
          setEmail(d.user.email || "");
        }
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Could not submit request." });
      } else {
        setFeedback({ type: "success", text: data.message });
        setSubject("");
        setMessage("");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-[#dad8d0] pb-4">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#66737e]">Support</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#141c24]">Subscriber Support</h1>
      </div>

      {feedback && (
        <div
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-[#bbf7d0] bg-[#ecfdf3] text-[#14532d]"
              : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-[4px] border border-[#dad8d0] bg-white p-6">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Subject
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
            Message
          </label>
          <textarea
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
          />
        </div>
        <Button type="submit" disabled={sending}>
          {sending ? "Submitting..." : "Submit Support Request"}
        </Button>
      </form>
    </div>
  );
}
