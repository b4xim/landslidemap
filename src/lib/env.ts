import { z } from "zod";
import path from "path";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_SUBDOMAIN_HOST: z.string().optional().default(""),
  COOKIE_DOMAIN: z.string().optional().default(""),
  AUTH_SECRET: z.string().min(16).default("dev-only-insecure-secret-change-in-production-min-32-chars"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(168),

  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),

  MAP_PROVIDER: z.enum(["google", "maplibre"]).default("google"),
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z.string().optional().default(""),

  RAZORPAY_MODE: z.enum(["test", "live"]).default("test"),
  RAZORPAY_KEY_ID: z.string().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().optional().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(""),
  RAZORPAY_PLAN_ID: z.string().optional().default(""),

  STORAGE_PROVIDER: z.enum(["local"]).default("local"),
  LOCAL_STORAGE_ROOT: z.string().default("./storage"),
  KML_IMPORT_DIRECTORY: z.string().default("./imports"),
  MAX_KML_UPLOAD_MB: z.coerce.number().int().positive().max(250).default(50),

  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.string().optional().default("false"),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().default("Landslide Map <noreply@landslidemap.in>"),
});

export function getEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
  }
  const data = parsed.data;
  return {
    ...data,
    LOCAL_STORAGE_ROOT_ABS: path.resolve(data.LOCAL_STORAGE_ROOT),
    KML_IMPORT_DIRECTORY_ABS: path.resolve(data.KML_IMPORT_DIRECTORY),
  };
}

export function isProductionSecretValid(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const secret = process.env.AUTH_SECRET || "";
  return secret.length >= 32 && !secret.includes("change_me") && !secret.includes("dev-only");
}
