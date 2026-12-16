"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function VerifyContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying email address...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Email verified.");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error verifying email.");
      });
  }, [token]);

  return (
    <div className="w-full max-w-md rounded-[4px] border border-[#dad8d0] bg-white p-8">
      <h1 className="text-xl font-semibold text-[#141c24]">Email Verification</h1>
      <div
        className={`mt-4 rounded-[4px] border px-4 py-3 text-sm ${
          status === "success"
            ? "border-[#bbf7d0] bg-[#ecfdf3] text-[#14532d]"
            : status === "error"
            ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
            : "border-[#dad8d0] bg-[#f7f6f2] text-[#43505c]"
        }`}
      >
        {message}
      </div>
      <div className="mt-6">
        <Link href="/login" className="text-sm font-medium text-[#143628] underline">
          Proceed to Sign In →
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#66737e]">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
