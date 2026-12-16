"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";

interface Enquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  adminNotes: string | null;
  createdAt: string;
}

export default function AdminSupportPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);

  const loadEnquiries = useCallback(async () => {
    const res = await fetch("/api/admin/support");
    if (res.ok) {
      const data = await res.json();
      setEnquiries(data.enquiries || []);
    }
  }, []);

  useEffect(() => {
    loadEnquiries();
  }, [loadEnquiries]);

  async function updateStatus(id: string, status: Enquiry["status"]) {
    await fetch("/api/admin/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await loadEnquiries();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Support</p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">Support Enquiries</h1>
      </div>

      <div className="space-y-4">
        {enquiries.length === 0 ? (
          <div className="rounded-[4px] border border-[#dad8d0] bg-white p-6 text-sm text-[#66737e]">
            No support enquiries submitted yet.
          </div>
        ) : (
          enquiries.map((e) => (
            <div key={e.id} className="rounded-[4px] border border-[#dad8d0] bg-white p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#141c24]">{e.subject}</h2>
                  <p className="text-xs text-[#66737e]">
                    {e.name} ({e.email}) • {new Date(e.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      e.status === "RESOLVED"
                        ? "success"
                        : e.status === "IN_PROGRESS"
                        ? "info"
                        : "warning"
                    }
                  >
                    {e.status}
                  </Badge>
                  <select
                    value={e.status}
                    onChange={(ev) => updateStatus(e.id, ev.target.value as Enquiry["status"])}
                    className="rounded-[4px] border border-[#b8b5aa] bg-white px-2 py-1 text-xs"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                </div>
              </div>
              <p className="text-sm text-[#43505c] whitespace-pre-wrap">{e.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
