"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface AdminAccount {
  id: string;
  email: string;
  roleCode: "ADMIN" | "SUPER_ADMIN";
  status: string;
  lastLoginAt: string | null;
  profile: { fullName: string } | null;
}

export default function AdminAdminsPage() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState<"ADMIN" | "SUPER_ADMIN">("ADMIN");
  const [promoteEmail, setPromoteEmail] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdmins = useCallback(async () => {
    const res = await fetch("/api/admin/admins");
    if (res.ok) {
      const data = await res.json();
      setAdmins(data.admins || []);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, fullName, password, roleCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error || "Failed to create admin"}`);
      return;
    }
    setFeedback(`Created ${roleCode} account for ${email}.`);
    setEmail("");
    setFullName("");
    setPassword("");
    await loadAdmins();
  }

  async function handlePromoteExisting(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/admins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: promoteEmail, roleCode: "ADMIN" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error || "Could not grant admin access"}`);
      return;
    }
    setFeedback(`Granted ADMIN panel access to ${promoteEmail}.`);
    setPromoteEmail("");
    await loadAdmins();
  }

  async function handleDemote(userId: string, userEmail: string) {
    if (!confirm(`Revoke admin panel access for ${userEmail}?`)) return;
    const res = await fetch("/api/admin/admins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, roleCode: "USER" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error || "Failed"}`);
      return;
    }
    setFeedback(`Revoked admin access for ${userEmail}.`);
    await loadAdmins();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
          Access Control
        </p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">Admin Users</h1>
        <p className="mt-1 text-xs text-white/75">
          Delegated ADMIN accounts see Overview, Users (excluding Super Admins), Subscriptions, Payments, District Maps, KML Upload (no VPS folder scan), and required Settings.
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#cfd8f3] bg-[#edf1fc] px-4 py-3 text-sm font-medium text-[#090d1a]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handlePromoteExisting}
          className="space-y-4 rounded-2xl border border-[#cfd8f3] bg-orbit-card-wash p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-[#090d1a]">
            Grant Admin Access to Existing User
          </h2>
          <p className="text-xs text-[#475569]">
            Promote an already-registered user by email to the restricted ADMIN panel role.
          </p>
          <input
            type="email"
            required
            placeholder="Existing user email"
            value={promoteEmail}
            onChange={(e) => setPromoteEmail(e.target.value)}
            className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm"
          />
          <Button type="submit">Grant ADMIN Access</Button>
        </form>

        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-[#090d1a]">Create New Administrator</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={10}
              placeholder="Password (min 10 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value as "ADMIN" | "SUPER_ADMIN")}
              className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-sm"
            >
              <option value="ADMIN">ADMIN (Delegated)</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            </select>
          </div>
          <Button type="submit">Create Administrator</Button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-medium text-[#090d1a]">
                  {a.profile?.fullName || "—"}
                </td>
                <td className="px-4 py-3">{a.email}</td>
                <td className="px-4 py-3">
                  <Badge tone={a.roleCode === "SUPER_ADMIN" ? "info" : "neutral"}>
                    {a.roleCode}
                  </Badge>
                </td>
                <td className="px-4 py-3">{a.status}</td>
                <td className="px-4 py-3 font-mono-gis">
                  {a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString("en-IN") : "Never"}
                </td>
                <td className="px-4 py-3 text-right">
                  {a.roleCode === "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => handleDemote(a.id, a.email)}
                      className="text-xs font-medium text-[#dc2626] underline"
                    >
                      Revoke Admin
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
