import { PrismaClient, RoleName } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto";

const prisma = new PrismaClient();

export const KERALA_DISTRICTS = [
  { name: "Thiruvananthapuram", slug: "thiruvananthapuram", code: "KL-01", displayOrder: 1, centerLat: 8.5241, centerLng: 76.9366, defaultZoom: 10 },
  { name: "Kollam", slug: "kollam", code: "KL-02", displayOrder: 2, centerLat: 8.8932, centerLng: 76.6141, defaultZoom: 10 },
  { name: "Pathanamthitta", slug: "pathanamthitta", code: "KL-03", displayOrder: 3, centerLat: 9.2648, centerLng: 76.787, defaultZoom: 10 },
  { name: "Alappuzha", slug: "alappuzha", code: "KL-04", displayOrder: 4, centerLat: 9.4981, centerLng: 76.3388, defaultZoom: 10 },
  { name: "Kottayam", slug: "kottayam", code: "KL-05", displayOrder: 5, centerLat: 9.5916, centerLng: 76.5222, defaultZoom: 10 },
  { name: "Idukki", slug: "idukki", code: "KL-06", displayOrder: 6, centerLat: 9.8495, centerLng: 77.1025, defaultZoom: 10 },
  { name: "Ernakulam", slug: "ernakulam", code: "KL-07", displayOrder: 7, centerLat: 9.9816, centerLng: 76.2999, defaultZoom: 10 },
  { name: "Thrissur", slug: "thrissur", code: "KL-08", displayOrder: 8, centerLat: 10.5276, centerLng: 76.2144, defaultZoom: 10 },
  { name: "Palakkad", slug: "palakkad", code: "KL-09", displayOrder: 9, centerLat: 10.7867, centerLng: 76.6548, defaultZoom: 10 },
  { name: "Malappuram", slug: "malappuram", code: "KL-10", displayOrder: 10, centerLat: 11.051, centerLng: 76.0711, defaultZoom: 10 },
  { name: "Kozhikode", slug: "kozhikode", code: "KL-11", displayOrder: 11, centerLat: 11.2588, centerLng: 75.7804, defaultZoom: 10 },
  { name: "Wayanad", slug: "wayanad", code: "KL-12", displayOrder: 12, centerLat: 11.6854, centerLng: 76.132, defaultZoom: 10 },
  { name: "Kannur", slug: "kannur", code: "KL-13", displayOrder: 13, centerLat: 11.8745, centerLng: 75.3704, defaultZoom: 10 },
  { name: "Kasaragod", slug: "kasaragod", code: "KL-14", displayOrder: 14, centerLat: 12.4996, centerLng: 74.9869, defaultZoom: 10 },
] as const;

async function main() {
  // 1. Roles
  const roles: Array<{ code: RoleName; name: string; description: string }> = [
    { code: RoleName.USER, name: "Subscriber / User", description: "Standard platform user and subscriber" },
    { code: RoleName.ADMIN, name: "Administrator", description: "Manage users, GIS datasets, content, and settings" },
    { code: RoleName.SUPER_ADMIN, name: "Super Administrator", description: "Full system control including admin accounts" },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description },
      create: role,
    });
  }

  // 2. All 14 Kerala Districts (never marked published unless an actual dataset is published)
  for (const district of KERALA_DISTRICTS) {
    await prisma.district.upsert({
      where: { slug: district.slug },
      update: {
        name: district.name,
        code: district.code,
        displayOrder: district.displayOrder,
        centerLat: district.centerLat,
        centerLng: district.centerLng,
        defaultZoom: district.defaultZoom,
      },
      create: {
        name: district.name,
        slug: district.slug,
        code: district.code,
        displayOrder: district.displayOrder,
        centerLat: district.centerLat,
        centerLng: district.centerLng,
        defaultZoom: district.defaultZoom,
        isPublished: false,
      },
    });
  }

  // 3. Single Commercial Subscription Plan
  await prisma.subscriptionPlan.upsert({
    where: { code: "landslide-map-premium" },
    update: {
      name: "Landslide Map Premium",
      description:
        "Full access to all published Kerala district landslide hazard maps, interactive GIS viewer, location & coordinate search, and dataset updates.",
      pricePaise: 199900,
      currency: "INR",
      billingCycle: "MONTHLY",
      razorpayPlanId: process.env.RAZORPAY_PLAN_ID || null,
      isActive: true,
    },
    create: {
      code: "landslide-map-premium",
      name: "Landslide Map Premium",
      description:
        "Full access to all published Kerala district landslide hazard maps, interactive GIS viewer, location & coordinate search, and dataset updates.",
      pricePaise: 199900,
      currency: "INR",
      billingCycle: "MONTHLY",
      razorpayPlanId: process.env.RAZORPAY_PLAN_ID || null,
      isActive: true,
    },
  });

  // 4. Initial Configurable Hazard Classifications
  const classifications = [
    {
      code: "VERY_HIGH",
      label: "Very High Hazard",
      description: "Zones with highest historical or terrain susceptibility",
      matchValues: ["very high", "very_high", "very-high", "vh", "critical", "severe", "zone iv", "4"],
      fillColor: "#7f1d1d",
      strokeColor: "#450a0a",
      fillOpacity: 0.55,
      strokeWidth: 1.5,
      sortOrder: 1,
      isDefault: false,
    },
    {
      code: "HIGH",
      label: "High Hazard",
      description: "Elevated landslide susceptibility zone",
      matchValues: ["high", "h", "zone iii", "3"],
      fillColor: "#dc2626",
      strokeColor: "#991b1b",
      fillOpacity: 0.48,
      strokeWidth: 1.5,
      sortOrder: 2,
      isDefault: false,
    },
    {
      code: "MODERATE",
      label: "Moderate Hazard",
      description: "Moderate susceptibility requiring terrain awareness",
      matchValues: ["moderate", "medium", "mod", "m", "zone ii", "2"],
      fillColor: "#d97706",
      strokeColor: "#92400e",
      fillOpacity: 0.42,
      strokeWidth: 1.25,
      sortOrder: 3,
      isDefault: false,
    },
    {
      code: "LOW",
      label: "Low Hazard",
      description: "Lower relative landslide susceptibility",
      matchValues: ["low", "l", "safe", "minimal", "zone i", "1"],
      fillColor: "#15803d",
      strokeColor: "#14532d",
      fillOpacity: 0.35,
      strokeWidth: 1.25,
      sortOrder: 4,
      isDefault: false,
    },
    {
      code: "UNCLASSIFIED",
      label: "Unclassified",
      description: "Features without a mapped hazard category",
      matchValues: ["unclassified", "unknown", "other", "na", ""],
      fillColor: "#64748b",
      strokeColor: "#334155",
      fillOpacity: 0.35,
      strokeWidth: 1,
      sortOrder: 99,
      isDefault: true,
    },
  ];

  for (const item of classifications) {
    await prisma.hazardClassification.upsert({
      where: { code: item.code },
      update: {},
      create: item,
    });
  }

  // 5. Singleton SystemSettings
  await prisma.systemSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      siteName: "Landslide Map",
      supportEmail: "landslidemap@gmail.com",
      siteDescription:
        "Commercial district-wise landslide hazard mapping and geospatial intelligence platform for Kerala.",
      mapProvider: process.env.MAP_PROVIDER || "google",
      defaultCenterLat: 10.5276,
      defaultCenterLng: 76.2144,
      defaultZoom: 7,
      hazardAttributeKey: "hazard_level",
      maintenanceMode: false,
      registrationEnabled: true,
      googleOAuthEnabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
  });

  // 6. Optional Super Admin bootstrap ONLY when explicitly provided via env
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD?.trim();
  const adminName = process.env.INITIAL_ADMIN_NAME?.trim() || "Platform Administrator";

  if (adminEmail && adminPassword) {
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash: await hashPassword(adminPassword),
          roleCode: RoleName.SUPER_ADMIN,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          profile: {
            create: {
              fullName: adminName,
            },
          },
        },
      });
      console.log(`Bootstrapped SUPER_ADMIN account for ${adminEmail}`);
    }
  }

  console.log("Seed completed: 3 roles, 14 Kerala districts, Landslide Map Premium plan, hazard classifications, and system settings.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
