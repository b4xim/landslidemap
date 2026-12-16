"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export default function UserProfilePage() {
  const [email, setEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [districtInterest, setDistrictInterest] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setEmail(d.user.email);
          setEmailVerified(Boolean(d.user.emailVerifiedAt));
          setFullName(d.user.profile?.fullName || "");
          setPhone(d.user.profile?.phone || "");
          setOrganization(d.user.profile?.organization || "");
          setDistrictInterest(d.user.profile?.districtInterest || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          organization: organization || null,
          districtInterest: districtInterest || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Could not update profile." });
      } else {
        setFeedback({ type: "success", text: "Profile updated." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleResendVerification() {
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const data = await res.json();
    setFeedback({
      type: res.ok ? "success" : "error",
      text: data.message || data.error || "Verification request processed.",
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-[#dad8d0] pb-4">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#66737e]">Account</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#141c24]">Profile Settings</h1>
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

      {loading ? (
        <div className="rounded-[4px] border border-[#dad8d0] bg-white p-6 text-sm text-[#66737e]">
          Loading profile...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4 rounded-[4px] border border-[#dad8d0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] pb-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#66737e]">Email</p>
              <p className="text-sm font-medium text-[#141c24]">{email}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={emailVerified ? "success" : "warning"}>
                {emailVerified ? "Verified" : "Unverified"}
              </Badge>
              {!emailVerified && (
                <Button type="button" size="sm" variant="outline" onClick={handleResendVerification}>
                  Resend Verification
                </Button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Organization
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Primary District of Interest
            </label>
            <input
              type="text"
              value={districtInterest}
              onChange={(e) => setDistrictInterest(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm focus:border-[#143628] focus:outline-none"
            />
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </form>
      )}
    </div>
  );
}
