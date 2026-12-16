"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface SettingsPayload {
  roleCode: "ADMIN" | "SUPER_ADMIN";
  settings: {
    siteName: string;
    logoUrl?: string | null;
    supportEmail: string;
    supportPhone?: string | null;
    supportDetails?: string | null;
    siteDescription: string;
    mapProvider?: "google" | "maplibre";
    defaultCenterLat?: number;
    defaultCenterLng?: number;
    defaultZoom?: number;
    hazardAttributeKey?: string;
    maintenanceMode: boolean;
    maintenanceMessage: string;
    registrationEnabled: boolean;
    googleOAuthEnabled?: boolean;
  };
  integrations: {
    razorpayConfigured: boolean;
    razorpayWebhookConfigured: boolean;
    razorpayMode: string;
    googleOAuthConfigured: boolean;
    googleMapsConfigured: boolean;
    storageProvider: string;
    localStorageRoot: string;
    kmlImportDirectory: string;
    smtpConfigured: boolean;
    appUrl: string;
  } | null;
}

export default function AdminSettingsPage() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    const res = await fetch("/api/admin/settings");
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.settings),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(`Error: ${json.error || "Could not update settings"}`);
      } else {
        setFeedback("System settings saved and logged.");
        await loadSettings();
      }
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 text-sm text-[#64748b]">
        Loading system settings...
      </div>
    );
  }

  const s = data.settings;
  const i = data.integrations;
  const isSuperAdmin = data.roleCode === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="bg-orbit-hero rounded-2xl border border-white/10 p-6 text-white shadow-sm">
        <p className="font-mono-gis text-xs uppercase tracking-wider text-[#93c5fd]">
          Configuration
        </p>
        <h1 className="mt-1 text-2xl font-normal tracking-tight">System Settings</h1>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#cfd8f3] bg-[#edf1fc] px-4 py-3 text-sm font-medium text-[#090d1a]">
          {feedback}
        </div>
      )}

      {/* Integration Status visible strictly to SUPER_ADMIN */}
      {isSuperAdmin && i && (
        <div className="rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-[#090d1a]">
            Integration &amp; Infrastructure Status
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[#e2e7f5] p-3.5">
              <p className="font-medium text-[#475569]">Razorpay ({i.razorpayMode})</p>
              <p className="mt-1.5 space-x-1">
                <Badge tone={i.razorpayConfigured ? "success" : "warning"}>
                  {i.razorpayConfigured ? "Configured" : "Keys Missing"}
                </Badge>
                <Badge tone={i.razorpayWebhookConfigured ? "success" : "warning"}>
                  {i.razorpayWebhookConfigured ? "Webhook Set" : "Webhook Unconfigured"}
                </Badge>
              </p>
            </div>
            <div className="rounded-xl border border-[#e2e7f5] p-3.5">
              <p className="font-medium text-[#475569]">Google Maps &amp; OAuth</p>
              <p className="mt-1.5 space-x-1">
                <Badge tone={i.googleMapsConfigured ? "success" : "warning"}>
                  {i.googleMapsConfigured ? "Maps Key Set" : "Maps Key Missing"}
                </Badge>
                <Badge tone={i.googleOAuthConfigured ? "success" : "warning"}>
                  {i.googleOAuthConfigured ? "OAuth Set" : "OAuth Unconfigured"}
                </Badge>
              </p>
            </div>
            <div className="rounded-xl border border-[#e2e7f5] p-3.5">
              <p className="font-medium text-[#475569]">Private Local Storage</p>
              <p className="mt-1.5 font-mono-gis text-[11px] text-[#090d1a]">
                Root: {i.localStorageRoot}
              </p>
              <p className="font-mono-gis text-[11px] text-[#64748b]">
                Imports: {i.kmlImportDirectory}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main System Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-6 rounded-2xl border border-[#e2e7f5] bg-white p-6 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium uppercase text-[#475569]">
              Website Name
            </label>
            <input
              type="text"
              value={s.siteName}
              onChange={(e) => setData({ ...data, settings: { ...s, siteName: e.target.value } })}
              className="mt-1 w-full rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase text-[#475569]">
              Support Email
            </label>
            <input
              type="email"
              value={s.supportEmail}
              onChange={(e) =>
                setData({ ...data, settings: { ...s, supportEmail: e.target.value } })
              }
              className="mt-1 w-full rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium uppercase text-[#475569]">
            Site Description
          </label>
          <input
            type="text"
            value={s.siteDescription}
            onChange={(e) =>
              setData({ ...data, settings: { ...s, siteDescription: e.target.value } })
            }
            className="mt-1 w-full rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
          />
        </div>

        {isSuperAdmin && (
          <div className="grid grid-cols-1 gap-4 border-t border-[#e2e7f5] pt-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase text-[#475569]">
                Map Provider
              </label>
              <select
                value={s.mapProvider || "google"}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: { ...s, mapProvider: e.target.value as "google" | "maplibre" },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-sm"
              >
                <option value="google">Google Maps JS API</option>
                <option value="maplibre">MapLibre Adapter</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase text-[#475569]">
                Default Zoom
              </label>
              <input
                type="number"
                min={3}
                max={18}
                value={s.defaultZoom ?? 7}
                onChange={(e) =>
                  setData({ ...data, settings: { ...s, defaultZoom: Number(e.target.value) } })
                }
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-[#e2e7f5] pt-4">
          <h3 className="text-sm font-semibold text-[#090d1a]">Access &amp; Maintenance Mode</h3>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={s.registrationEnabled}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: { ...s, registrationEnabled: e.target.checked },
                  })
                }
              />
              Allow New Registrations
            </label>
            {isSuperAdmin && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(s.googleOAuthEnabled)}
                  onChange={(e) =>
                    setData({
                      ...data,
                      settings: { ...s, googleOAuthEnabled: e.target.checked },
                    })
                  }
                />
                Enable Google OAuth
              </label>
            )}
            <label className="flex items-center gap-2 font-semibold text-[#dc2626]">
              <input
                type="checkbox"
                checked={s.maintenanceMode}
                onChange={(e) =>
                  setData({ ...data, settings: { ...s, maintenanceMode: e.target.checked } })
                }
              />
              Enable Maintenance Mode
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase text-[#475569]">
              Maintenance Banner Message
            </label>
            <input
              type="text"
              value={s.maintenanceMessage}
              onChange={(e) =>
                setData({ ...data, settings: { ...s, maintenanceMessage: e.target.value } })
              }
              className="mt-1 w-full rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </form>
    </div>
  );
}
