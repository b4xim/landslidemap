import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  phone: z.string().trim().max(24).optional(),
  organization: z.string().trim().max(120).optional(),
  districtInterest: z.string().trim().max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).optional().nullable(),
  organization: z.string().trim().max(120).optional().nullable(),
  districtInterest: z.string().trim().max(64).optional().nullable(),
});

export const manualGrantSchema = z.object({
  userId: z.string().min(1),
  durationDays: z.coerce.number().int().min(1).max(3650).optional(),
  expiresAt: z.string().datetime().optional(),
  reason: z.string().trim().min(3, "Reason is required").max(500),
});

export const manualExtendSchema = z.object({
  grantId: z.string().min(1).optional(),
  extraDays: z.coerce.number().int().min(1).max(3650),
  reason: z.string().trim().min(3, "Reason is required").max(500),
});

export const revokeGrantSchema = z.object({
  reason: z.string().trim().min(3, "Revocation reason is required").max(500),
});

export const suspendUserSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  reason: z.string().trim().max(500).optional(),
});

export const supportEnquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(5000),
});

export const contentSchema = z.object({
  type: z.enum(["ARTICLE", "AWARENESS", "SAFETY", "FAQ"]),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(500).optional().nullable(),
  bodyMarkdown: z.string().trim().min(10),
  isPublished: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().min(5).max(3000),
  severity: z.enum(["INFO", "WARNING", "UPDATE"]).default("INFO"),
  isPublished: z.boolean().default(false),
});

export const systemSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(120),
  logoUrl: z.string().trim().max(500).optional().nullable(),
  supportEmail: z.string().trim().email(),
  supportPhone: z.string().trim().max(40).optional().nullable(),
  supportDetails: z.string().trim().max(1000).optional().nullable(),
  siteDescription: z.string().trim().min(10).max(500),
  mapProvider: z.enum(["google", "maplibre"]),
  defaultCenterLat: z.coerce.number().min(-90).max(90),
  defaultCenterLng: z.coerce.number().min(-180).max(180),
  defaultZoom: z.coerce.number().int().min(3).max(18),
  hazardAttributeKey: z.string().trim().min(1).max(100),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().min(5).max(500),
  registrationEnabled: z.boolean(),
  googleOAuthEnabled: z.boolean(),
});

export const hazardClassificationSchema = z.object({
  code: z.string().trim().min(1).max(60).toUpperCase(),
  label: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional().nullable(),
  matchValues: z.array(z.string().trim().toLowerCase()),
  fillColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid hex color required"),
  strokeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid hex color required"),
  fillOpacity: z.coerce.number().min(0).max(1),
  strokeWidth: z.coerce.number().min(0).max(10),
  sortOrder: z.coerce.number().int().min(0).max(999),
  isDefault: z.boolean().default(false),
});
