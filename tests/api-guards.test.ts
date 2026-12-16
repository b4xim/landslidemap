import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { RoleName } from "@prisma/client";

// Mock auth and subscription services to verify server-side route enforcement directly
vi.mock("@/services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/auth")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(),
    requireUser: vi.fn(),
    requireAdmin: vi.fn(),
    requireSuperAdmin: vi.fn(),
  };
});

vi.mock("@/services/subscription", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/subscription")>();
  return {
    ...actual,
    getUserSubscriptionAccess: vi.fn(),
  };
});

import * as authSvc from "@/services/auth";
import * as subSvc from "@/services/subscription";
import { GET as getDistrictGeojson } from "@/app/api/districts/[slug]/geojson/route";
import { GET as getAdminUsers } from "@/app/api/admin/users/route";
import { GET as getAdminSettings } from "@/app/api/admin/settings/route";
import { POST as postBulkImport } from "@/app/api/admin/kml/bulk-import/route";
import { GET as getAuditLogs } from "@/app/api/admin/audit-logs/route";

describe("Protected API Server-Side Authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated access to protected GeoJSON endpoint with 401", async () => {
    vi.mocked(authSvc.requireUser).mockRejectedValue(new authSvc.AuthError("Authentication required", 401));
    const req = new NextRequest("http://localhost:3000/api/districts/idukki/geojson");
    const res = await getDistrictGeojson(req, { params: Promise.resolve({ slug: "idukki" }) });
    expect(res.status).toBe(401);
  });

  it("rejects authenticated user without active subscription with 403 on protected GeoJSON", async () => {
    vi.mocked(authSvc.requireUser).mockResolvedValue({
      id: "user_1",
      email: "user@example.com",
      roleCode: RoleName.USER,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      fullName: "Test User",
      phone: null,
      organization: null,
      districtInterest: null,
      sessionId: "sess_1",
    });
    vi.mocked(subSvc.getUserSubscriptionAccess).mockResolvedValue({
      hasAccess: false,
      accessSource: "NONE",
      statusLabel: "INACTIVE",
      expiresAt: null,
      activeSubscriptionId: null,
      razorpaySubscriptionId: null,
      activeGrantId: null,
      cancelAtCycleEnd: false,
    });

    const req = new NextRequest("http://localhost:3000/api/districts/idukki/geojson");
    const res = await getDistrictGeojson(req, { params: Promise.resolve({ slug: "idukki" }) });
    expect(res.status).toBe(403);
  });

  it("blocks normal USER from admin endpoints with 403", async () => {
    vi.mocked(authSvc.requireAdmin).mockRejectedValue(
      new authSvc.AuthError("Administrator access required", 403)
    );

    const usersRes = await getAdminUsers(new NextRequest("http://localhost:3000/api/admin/users"));
    expect(usersRes.status).toBe(403);

    const settingsRes = await getAdminSettings();
    expect(settingsRes.status).toBe(403);
  });

  it("blocks delegated ADMIN from SUPER_ADMIN-only bulk import and audit-logs endpoints with 403", async () => {
    vi.mocked(authSvc.requireSuperAdmin).mockRejectedValue(
      new authSvc.AuthError("Super administrator access required", 403)
    );

    const bulkRes = await postBulkImport(
      new NextRequest("http://localhost:3000/api/admin/kml/bulk-import", { method: "POST" })
    );
    expect(bulkRes.status).toBe(403);

    const auditRes = await getAuditLogs(
      new NextRequest("http://localhost:3000/api/admin/audit-logs")
    );
    expect(auditRes.status).toBe(403);
  });
});
