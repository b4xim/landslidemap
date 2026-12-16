import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { assertSameOrigin } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { registerSchema, resetPasswordSchema } from "@/lib/validation";

describe("Authentication Crypto, Validation & Security Controls", () => {
  it("hashes and verifies passwords with scrypt timing-safe check", async () => {
    const hash = await hashPassword("KeralaGIS2026!");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("KeralaGIS2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPass2026!", hash)).toBe(false);
  });

  it("enforces strong password and valid email rules on registration", () => {
    expect(
      registerSchema.safeParse({
        fullName: "Asha Menon",
        email: "asha@example.com",
        password: "Password123",
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        fullName: "Asha",
        email: "not-an-email",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        token: "1234567890abcdef1234567890abcdef",
        password: "NewPassword99",
      }).success
    ).toBe(true);
  });

  it("blocks cross-origin state-changing requests via assertSameOrigin", () => {
    const sameOriginReq = new NextRequest("https://landslidemap.in/api/user/profile", {
      method: "PUT",
      headers: {
        origin: "https://landslidemap.in",
        host: "landslidemap.in",
      },
    });
    expect(assertSameOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new NextRequest("https://landslidemap.in/api/user/profile", {
      method: "PUT",
      headers: {
        origin: "https://attacker.example",
        host: "landslidemap.in",
      },
    });
    expect(assertSameOrigin(crossOriginReq)).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(false);
  });
});
