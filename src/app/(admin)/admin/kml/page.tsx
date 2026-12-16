"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface KmlDistrictNode {
  id: string;
  name: string;
  slug: string;
  code: string;
  isPublished: boolean;
  datasets: Array<{
    id: string;
    title: string;
    publishedVersionId: string | null;
    versions: Array<{
      id: string;
      versionNumber: number;
      status: string;
      featureCount: number;
      publicationDate: string | null;
      publishedAt: string | null;
      processingError: string | null;
      attributeKeys: string[];
      createdAt: string;
      kmlFile: {
        originalFilename: string;
        sizeBytes: number;
      };
      createdBy: { email: string } | null;
    }>;
  }>;
}

interface BulkImportReport {
  directory: string;
  scannedFiles: number;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  items: Array<{
    filename: string;
    matchedDistrictSlug: string | null;
    status: string;
    message: string;
    featureCount?: number;
  }>;
}

export default function AdminKmlPage() {
  const [districts, setDistricts] = useState<KmlDistrictNode[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Upload form state
  const [districtId, setDistrictId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sourceAttribution, setSourceAttribution] = useState("");
  const [publicationDate, setPublicationDate] = useState("");
  const [uploading, setUploading] = useState(false);

  // Bulk folder import state
  const [bulkBusy, setBulkBusy] = useState(false);
  const [mappingJson, setMappingJson] = useState("");
  const [bulkReport, setBulkReport] = useState<BulkImportReport | null>(null);

  const loadKmlData = useCallback(async () => {
    setLoading(true);
    const [res, meRes] = await Promise.all([fetch("/api/admin/kml"), fetch("/api/auth/me")]);
    if (meRes.ok) {
      const me = await meRes.json();
      setIsSuperAdmin(me.user?.roleCode === "SUPER_ADMIN");
    }
    if (res.ok) {
      const data = await res.json();
      setDistricts(data.districts || []);
      if (!districtId && data.districts?.[0]?.id) {
        setDistrictId(data.districts[0].id);
      }
    }
    setLoading(false);
  }, [districtId]);

  useEffect(() => {
    loadKmlData();
  }, [loadKmlData]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !districtId) return;
    setUploading(true);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("districtId", districtId);
      fd.append("file", file);
      if (title) fd.append("title", title);
      if (description) fd.append("description", description);
      if (sourceAttribution) fd.append("sourceAttribution", sourceAttribution);
      if (publicationDate) fd.append("publicationDate", publicationDate);

      const res = await fetch("/api/admin/kml/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "KML upload failed." });
      } else {
        setFeedback({
          type: "success",
          text: `KML uploaded and processed (${data.result?.report?.featureCount ?? 0} features). Status: READY_PREVIEW. Review and click Publish when ready.`,
        });
        setFile(null);
        setTitle("");
        setDescription("");
        setSourceAttribution("");
        await loadKmlData();
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleBulkImport() {
    setBulkBusy(true);
    setFeedback(null);
    setBulkReport(null);

    let explicitMapping: Record<string, string> | undefined;
    if (mappingJson.trim()) {
      try {
        explicitMapping = JSON.parse(mappingJson);
      } catch {
        setFeedback({ type: "error", text: "Invalid JSON in explicit district mapping." });
        setBulkBusy(false);
        return;
      }
    }

    try {
      const res = await fetch("/api/admin/kml/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ explicitMapping }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Bulk import failed." });
      } else {
        setBulkReport(data.report);
        await loadKmlData();
      }
    } finally {
      setBulkBusy(false);
    }
  }

  async function handlePublish(versionId: string, confirmOverwrite = false) {
    setFeedback(null);
    const res = await fetch(`/api/admin/kml/versions/${versionId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmOverwrite }),
    });
    const data = await res.json();

    if (res.status === 409 && data.requiresConfirmation) {
      if (
        window.confirm(
          "This district already has a published map. Confirm replacing the active published version with this version? (The previous version will be archived for rollback.)"
        )
      ) {
        await handlePublish(versionId, true);
      }
      return;
    }

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Could not publish version." });
      return;
    }

    setFeedback({ type: "success", text: "Map version published successfully." });
    await loadKmlData();
  }

  async function handleUnpublish(versionId: string) {
    if (!confirm("Unpublish this district's active hazard map from subscribers?")) return;
    const res = await fetch(`/api/admin/kml/versions/${versionId}`, { method: "POST" });
    if (res.ok) {
      setFeedback({ type: "success", text: "District map unpublished." });
      await loadKmlData();
    }
  }

  async function handleDelete(versionId: string) {
    if (!confirm("Permanently delete this map version and its unused files?")) return;
    const res = await fetch(`/api/admin/kml/versions/${versionId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Delete failed." });
    } else {
      setFeedback({ type: "success", text: "Map version deleted." });
      await loadKmlData();
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
          GIS Data Pipeline
        </p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">KML Management</h1>
        <p className="mt-1 text-sm text-white/75">
          Upload district KML files or run a bulk import from the private VPS import folder. All uploads convert to GeoJSON and enter preview before explicit publication.
        </p>
      </div>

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

      {/* Upload & Bulk Import Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleUpload}
          className={`space-y-4 rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs ${
            isSuperAdmin ? "lg:col-span-7" : "lg:col-span-12"
          }`}
        >
          <h2 className="text-base font-semibold text-[#141c24]">A. Dashboard KML Upload</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Kerala District
              </label>
              <select
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}
                required
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-3 py-2 text-sm"
              >
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                KML File (.kml)
              </label>
              <input
                type="file"
                accept=".kml"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1.5 w-full text-xs file:mr-3 file:rounded-[4px] file:border file:border-[#b8b5aa] file:bg-[#f7f6f2] file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Map Title (Optional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Idukki Hazard Zones 2026"
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Publication Date (Optional)
              </label>
              <input
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Source Attribution (Optional)
            </label>
            <input
              type="text"
              value={sourceAttribution}
              onChange={(e) => setSourceAttribution(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
              Description / Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>

          <Button type="submit" disabled={uploading || !file}>
            {uploading ? "Validating & Converting..." : "Upload & Process KML"}
          </Button>
        </form>

        {isSuperAdmin && (
          <div className="space-y-4 rounded-2xl border border-[#cfd8f3] bg-orbit-card-wash p-6 shadow-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#141c24]">B. Private VPS Folder Bulk Import</h2>
            <p className="text-xs leading-relaxed text-[#43505c]">
              Scans the private server folder (<code className="font-mono-gis">/srv/landslidemap/imports/</code> in Docker/VPS) for district KML files (e.g., <code className="font-mono-gis">idukki.kml</code>, <code className="font-mono-gis">wayanad.kml</code>) or <code className="font-mono-gis">manifest.json</code>. Originals remain untouched.
            </p>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#43505c]">
                Optional Explicit Filename Mapping (JSON)
              </label>
              <textarea
                rows={3}
                value={mappingJson}
                onChange={(e) => setMappingJson(e.target.value)}
                placeholder='{"idukki_final_v2.kml": "idukki"}'
                className="mt-1.5 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 font-mono-gis text-xs"
              />
            </div>

            <Button type="button" variant="secondary" onClick={handleBulkImport} disabled={bulkBusy}>
              {bulkBusy ? "Scanning & Importing..." : "Scan Import Folder & Process"}
            </Button>

            {bulkReport && (
              <div className="rounded-[4px] border border-[#dad8d0] bg-[#f7f6f2] p-3 text-xs space-y-2">
                <p className="font-semibold text-[#141c24]">
                  Scanned {bulkReport.scannedFiles} file(s): {bulkReport.importedCount} imported,{" "}
                  {bulkReport.skippedCount} skipped, {bulkReport.errorCount} error(s)
                </p>
                <ul className="space-y-1 max-h-40 overflow-y-auto">
                  {bulkReport.items.map((item) => (
                    <li key={item.filename} className="border-t border-[#dad8d0] pt-1">
                      <span className="font-mono-gis font-medium">{item.filename}</span> →{" "}
                      <span className="font-semibold">{item.status}</span>: {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* District Version History */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#141c24]">District Datasets &amp; Version History</h2>
        {loading ? (
          <div className="rounded-[4px] border border-[#dad8d0] bg-white p-6 text-sm text-[#66737e]">
            Loading version registry...
          </div>
        ) : (
          districts.map((d) => {
            const versions = d.datasets.flatMap((ds) => ds.versions);
            return (
              <div key={d.id} className="rounded-2xl border border-[#e2e7f5] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efede7] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-gis text-xs text-[#66737e]">{d.code}</span>
                    <h3 className="text-base font-semibold text-[#141c24]">{d.name}</h3>
                    <Badge tone={d.isPublished ? "success" : "neutral"}>
                      {d.isPublished ? "Published" : "Unpublished"}
                    </Badge>
                  </div>
                  <span className="font-mono-gis text-xs text-[#66737e]">
                    {versions.length} version(s)
                  </span>
                </div>

                {versions.length === 0 ? (
                  <p className="mt-3 text-xs text-[#66737e]">No KML versions uploaded yet.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="border-b border-[#dad8d0] text-[#66737e] uppercase">
                        <tr>
                          <th className="py-2 pr-4">Ver</th>
                          <th className="py-2 pr-4">Original KML</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4">Features</th>
                          <th className="py-2 pr-4">Uploaded</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efede7]">
                        {versions.map((v) => (
                          <tr key={v.id}>
                            <td className="py-2.5 pr-4 font-mono-gis font-semibold">
                              v{v.versionNumber}
                            </td>
                            <td className="py-2.5 pr-4">
                              <span className="font-mono-gis">{v.kmlFile.originalFilename}</span>
                              {v.processingError && (
                                <p className="mt-0.5 text-[#991b1b]">{v.processingError}</p>
                              )}
                            </td>
                            <td className="py-2.5 pr-4">
                              <Badge
                                tone={
                                  v.status === "PUBLISHED"
                                    ? "success"
                                    : v.status === "FAILED"
                                    ? "danger"
                                    : v.status === "READY_PREVIEW"
                                    ? "info"
                                    : "neutral"
                                }
                              >
                                {v.status}
                              </Badge>
                            </td>
                            <td className="py-2.5 pr-4 font-mono-gis">{v.featureCount}</td>
                            <td className="py-2.5 pr-4 font-mono-gis text-[#66737e]">
                              {new Date(v.createdAt).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 text-right space-x-2">
                              {(v.status === "READY_PREVIEW" ||
                                v.status === "PUBLISHED" ||
                                v.status === "ARCHIVED") && (
                                <Link
                                  href={`/map?district=${d.slug}&previewVersionId=${v.id}`}
                                  className="inline-block rounded-[3px] border border-[#b8b5aa] px-2 py-1 text-[11px] font-medium hover:bg-[#f7f6f2]"
                                >
                                  Preview
                                </Link>
                              )}
                              <a
                                href={`/api/admin/kml/versions/${v.id}`}
                                className="inline-block rounded-[3px] border border-[#b8b5aa] px-2 py-1 text-[11px] font-medium hover:bg-[#f7f6f2]"
                              >
                                Raw KML
                              </a>
                              {(v.status === "READY_PREVIEW" || v.status === "ARCHIVED") && (
                                <button
                                  type="button"
                                  onClick={() => handlePublish(v.id)}
                                  className="rounded-[3px] bg-[#143628] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#0e261c]"
                                >
                                  {v.status === "ARCHIVED" ? "Rollback & Publish" : "Publish"}
                                </button>
                              )}
                              {v.status === "PUBLISHED" && (
                                <button
                                  type="button"
                                  onClick={() => handleUnpublish(v.id)}
                                  className="rounded-[3px] border border-[#92400e] px-2 py-1 text-[11px] font-medium text-[#92400e] hover:bg-[#fffbeb]"
                                >
                                  Unpublish
                                </button>
                              )}
                              {v.status !== "PUBLISHED" && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(v.id)}
                                  className="rounded-[3px] border border-[#fecaca] px-2 py-1 text-[11px] font-medium text-[#991b1b] hover:bg-[#fef2f2]"
                                >
                                  Delete
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
