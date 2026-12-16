"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface ContentItem {
  id: string;
  type: "ARTICLE" | "AWARENESS" | "SAFETY" | "FAQ";
  slug: string;
  title: string;
  summary: string | null;
  bodyMarkdown: string;
  isPublished: boolean;
  sortOrder: number;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  severity: "INFO" | "WARNING" | "UPDATE";
  isPublished: boolean;
}

export default function AdminContentPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Content form
  const [editId, setEditId] = useState<string | null>(null);
  const [type, setType] = useState<ContentItem["type"]>("ARTICLE");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [isPublished, setIsPublished] = useState(true);

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annSeverity, setAnnSeverity] = useState<AnnouncementItem["severity"]>("INFO");
  const [annPublished, setAnnPublished] = useState(true);

  const loadAll = useCallback(async () => {
    const [cRes, aRes] = await Promise.all([
      fetch("/api/admin/content"),
      fetch("/api/admin/announcements"),
    ]);
    if (cRes.ok) {
      const c = await cRes.json();
      setItems(c.items || []);
    }
    if (aRes.ok) {
      const a = await aRes.json();
      setAnnouncements(a.announcements || []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveContent(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editId ?? undefined,
        type,
        slug,
        title,
        summary: summary || null,
        bodyMarkdown,
        isPublished,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error || "Could not save content"}`);
      return;
    }
    setFeedback("Content saved.");
    setEditId(null);
    setSlug("");
    setTitle("");
    setSummary("");
    setBodyMarkdown("");
    await loadAll();
  }

  async function deleteContent(id: string) {
    if (!confirm("Delete this content item?")) return;
    await fetch(`/api/admin/content?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll();
  }

  async function saveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: annTitle,
        body: annBody,
        severity: annSeverity,
        isPublished: annPublished,
      }),
    });
    if (res.ok) {
      setAnnTitle("");
      setAnnBody("");
      setFeedback("Announcement saved.");
      await loadAll();
    }
  }

  async function deleteAnnouncement(id: string) {
    await fetch(`/api/admin/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">CMS</p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">Content &amp; Announcements</h1>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#cfd8f3] bg-[#edf1fc] px-4 py-3 text-sm">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={saveContent}
          className="space-y-4 rounded-[4px] border border-[#dad8d0] bg-white p-6 lg:col-span-6"
        >
          <h2 className="text-base font-semibold text-[#141c24]">
            {editId ? "Edit Content Item" : "Create Article / Safety / FAQ"}
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium uppercase text-[#43505c]">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ContentItem["type"])}
                className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-3 py-2 text-sm"
              >
                <option value="ARTICLE">Educational Article</option>
                <option value="AWARENESS">Landslide Awareness</option>
                <option value="SAFETY">Safety Information</option>
                <option value="FAQ">FAQ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase text-[#43505c]">URL Slug</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="monsoon-preparedness"
                className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 font-mono-gis text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Title / Question</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Summary (Optional)</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Body</label>
            <textarea
              rows={5}
              required
              value={bodyMarkdown}
              onChange={(e) => setBodyMarkdown(e.target.value)}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Publish publicly
          </label>

          <div className="flex gap-2">
            <Button type="submit">{editId ? "Update Item" : "Create Item"}</Button>
            {editId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditId(null);
                  setSlug("");
                  setTitle("");
                  setSummary("");
                  setBodyMarkdown("");
                }}
              >
                Cancel Edit
              </Button>
            )}
          </div>
        </form>

        <form
          onSubmit={saveAnnouncement}
          className="space-y-4 rounded-[4px] border border-[#dad8d0] bg-white p-6 lg:col-span-6"
        >
          <h2 className="text-base font-semibold text-[#141c24]">Publish Subscriber Announcement</h2>
          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Title</label>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Severity</label>
            <select
              value={annSeverity}
              onChange={(e) => setAnnSeverity(e.target.value as AnnouncementItem["severity"])}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] bg-white px-3 py-2 text-sm"
            >
              <option value="INFO">INFO</option>
              <option value="UPDATE">UPDATE</option>
              <option value="WARNING">WARNING</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase text-[#43505c]">Message</label>
            <textarea
              rows={4}
              required
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="mt-1 w-full rounded-[4px] border border-[#b8b5aa] px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={annPublished}
              onChange={(e) => setAnnPublished(e.target.checked)}
            />
            Visible in user dashboard
          </label>
          <Button type="submit">Post Announcement</Button>

          {announcements.length > 0 && (
            <div className="border-t border-[#efede7] pt-4 space-y-2">
              <h3 className="text-xs font-semibold uppercase text-[#66737e]">Existing Announcements</h3>
              {announcements.map((a) => (
                <div key={a.id} className="flex items-center justify-between text-xs border-b border-[#efede7] pb-2">
                  <div>
                    <Badge tone={a.isPublished ? "success" : "neutral"}>{a.severity}</Badge>
                    <span className="ml-2 font-medium">{a.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(a.id)}
                    className="text-[#991b1b] underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Content Registry */}
      <div className="rounded-[4px] border border-[#dad8d0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#141c24]">All Content Items</h2>
        {items.length === 0 ? (
          <p className="mt-3 text-sm text-[#66737e]">No custom CMS articles or FAQs created yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#efede7] text-xs">
            {items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Badge tone="neutral">{item.type}</Badge>
                  <Badge tone={item.isPublished ? "success" : "warning"} className="ml-1.5">
                    {item.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <span className="ml-2 text-sm font-medium text-[#141c24]">{item.title}</span>
                  <span className="ml-2 font-mono-gis text-[#66737e]">/{item.slug}</span>
                </div>
                <div className="space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(item.id);
                      setType(item.type);
                      setSlug(item.slug);
                      setTitle(item.title);
                      setSummary(item.summary || "");
                      setBodyMarkdown(item.bodyMarkdown);
                      setIsPublished(item.isPublished);
                    }}
                    className="underline text-[#143628]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteContent(item.id)}
                    className="underline text-[#991b1b]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
