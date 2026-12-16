"use client";

import React, { useCallback, useEffect, useState } from "react";

interface AuditEntry {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actor: {
    email: string;
    roleCode: string;
    profile: { fullName: string } | null;
  } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [filter, setFilter] = useState("");

  const loadLogs = useCallback(async () => {
    const q = filter ? `?action=${encodeURIComponent(filter)}` : "";
    const res = await fetch(`/api/admin/audit-logs${q}`);
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs || []);
    }
  }, [filter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="bg-orbit-hero flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <div>
          <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">Security</p>
          <h1 className="mt-1 text-2xl font-normal tracking-tight">Audit Logs</h1>
        </div>
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by action (e.g. KML, GRANT)..."
          className="w-64 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/60 focus:border-white focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e7f5] bg-white shadow-xs">
        {logs.length === 0 ? (
          <p className="p-6 text-sm text-[#64748b]">No audit events recorded yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#e2e7f5] bg-[#f5f7fc] uppercase text-[#475569]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Metadata</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 font-mono-gis whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5">
                    {log.actor ? `${log.actor.email} (${log.actor.roleCode})` : "System / Webhook"}
                  </td>
                  <td className="px-4 py-2.5 font-mono-gis font-semibold text-[#143628]">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5 font-mono-gis">
                    {log.targetType ? `${log.targetType}:${log.targetId}` : "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono-gis text-[11px] text-[#43505c] max-w-xs truncate">
                    {log.metadata ? JSON.stringify(log.metadata) : "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono-gis text-[#66737e]">
                    {log.ipAddress || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
