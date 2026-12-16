"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  organization: string | null;
  roleCode: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  entitlement: {
    hasAccess: boolean;
    accessSource: string;
    statusLabel: string;
    expiresAt: string | null;
  };
  latestPayment: {
    id: string;
    status: string;
    amountPaise: number;
    createdAt: string;
  } | null;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [grantDays, setGrantDays] = useState("30");
  const [grantReason, setGrantReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/admin/users?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
    setLoading(false);
  }, [query, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  async function runAction(body: Record<string, unknown>, successMsg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error || "Action failed"}`);
      return;
    }
    setFeedback(successMsg);
    setSelectedUser(null);
    setGrantReason("");
    await fetchUsers();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Accounts</p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">User Management</h1>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#cfd8f3] bg-[#edf1fc] px-4 py-3 text-sm text-[#090d1a]">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full max-w-sm rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm focus:border-[#25439a] focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-sm text-[#64748b]">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-sm text-[#64748b]">No matching user accounts found.</div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase tracking-wider text-[#475569]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Subscription</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Last Payment</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#f7f6f2]/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141c24]">{u.fullName}</p>
                    <p className="text-[#66737e]">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono-gis">
                    {new Date(u.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={u.status === "ACTIVE" ? "success" : "danger"}>{u.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={u.entitlement.hasAccess ? "success" : "neutral"}>
                      {u.entitlement.statusLabel}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono-gis">
                    {u.entitlement.expiresAt
                      ? new Date(u.entitlement.expiresAt).toLocaleDateString("en-IN")
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {u.latestPayment ? (
                      <Badge tone={u.latestPayment.status === "CAPTURED" ? "success" : "danger"}>
                        {u.latestPayment.status}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelectedUser(u)}>
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* User Action Panel */}
      {selectedUser && (
        <div className="rounded-[4px] border border-[#143628] bg-white p-6 space-y-5">
          <div className="flex items-start justify-between border-b border-[#efede7] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#141c24]">{selectedUser.fullName}</h2>
              <p className="text-xs text-[#66737e]">
                {selectedUser.email} • Role: {selectedUser.roleCode} • Source:{" "}
                {selectedUser.entitlement.accessSource}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setSelectedUser(null)}>
              Close
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Manual Grant */}
            <div className="space-y-3 rounded-[4px] border border-[#dad8d0] bg-[#f7f6f2] p-4">
              <h3 className="text-sm font-semibold text-[#141c24]">
                Grant / Extend Manual Subscription
              </h3>
              <p className="text-xs text-[#66737e]">
                Recorded separately from Razorpay payments. Does not create fake payment records.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase text-[#43505c]">
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={grantDays}
                    onChange={(e) => setGrantDays(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase text-[#43505c]">
                    Internal Reason
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Institutional pilot"
                    value={grantReason}
                    onChange={(e) => setGrantReason(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    runAction(
                      {
                        action: "grant_manual",
                        userId: selectedUser.id,
                        durationDays: Number(grantDays),
                        reason: grantReason || "Administrative manual grant",
                      },
                      `Granted ${grantDays} days manual access to ${selectedUser.email}.`
                    )
                  }
                >
                  Grant Access
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    runAction(
                      {
                        action: "extend_manual",
                        userId: selectedUser.id,
                        extraDays: Number(grantDays),
                        reason: grantReason || "Manual extension",
                      },
                      `Extended manual grant for ${selectedUser.email} by ${grantDays} days.`
                    )
                  }
                >
                  Extend Existing Grant
                </Button>
              </div>
            </div>

            {/* Revoke & Account Status */}
            <div className="space-y-3 rounded-[4px] border border-[#dad8d0] bg-[#f7f6f2] p-4">
              <h3 className="text-sm font-semibold text-[#141c24]">
                Revocation &amp; Account Controls
              </h3>
              <p className="text-xs text-[#66737e]">
                All revocations and suspensions are permanently recorded in the audit log.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    const reason = window.prompt(
                      `Confirm revoking subscription access for ${selectedUser.email}. Enter reason:`
                    );
                    if (!reason) return;
                    runAction(
                      { action: "revoke_access", userId: selectedUser.id, reason },
                      `Revoked subscription access for ${selectedUser.email}.`
                    );
                  }}
                >
                  Revoke Subscription Access
                </Button>

                {selectedUser.status === "ACTIVE" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!confirm(`Suspend account ${selectedUser.email}?`)) return;
                      runAction(
                        { action: "set_status", userId: selectedUser.id, status: "SUSPENDED" },
                        `Suspended ${selectedUser.email}.`
                      );
                    }}
                  >
                    Suspend Account
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      runAction(
                        { action: "set_status", userId: selectedUser.id, status: "ACTIVE" },
                        `Reactivated ${selectedUser.email}.`
                      )
                    }
                  >
                    Reactivate Account
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
